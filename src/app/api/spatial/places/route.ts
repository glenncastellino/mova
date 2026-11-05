import {NextRequest,NextResponse} from 'next/server';
import {fail,isCoordinate} from '@/lib/net';
import {dedupeGooglePoints,normalizeNearbyGooglePlaces,planGoogleSpatialQueries,
 type NearbyJob,type GoogleSpatialResult,type AmenityKind} from '@/lib/google-spatial';
import type {Coord} from '@/lib/types';

export const runtime='nodejs';
const resolveKey=()=>process.env.GOOGLE_PLACES_API_KEY||process.env.GOOGLE_MAPS_SERVER_API_KEY||
 process.env.GOOGLE_ROUTES_API_KEY||'';
const response=(payload:Record<string,unknown>,status=200)=>NextResponse.json(payload,{
 status,headers:{'Cache-Control':'no-store'}});
type Body={rentals?:unknown;kinds?:unknown};
type JobOutcome={ok:boolean;kind:AmenityKind;pois:GoogleSpatialResult['pois'];
 coverage:GoogleSpatialResult['coverage'];error?:string};
const number=(x:unknown)=>typeof x==='number'&&Number.isFinite(x)?x:NaN;
function safePoints(raw:unknown):Coord[]{
 if(!Array.isArray(raw))return [];
 return raw.slice(0,160).map(r=>{
  const p=(r&&typeof r==='object'?r:{}) as {lat?:unknown;lon?:unknown};
  return {lat:number(p.lat),lon:number(p.lon)};
 }).filter(p=>isCoordinate(p.lat,p.lon));
}
async function queryGoogle(job:NearbyJob,key:string):Promise<JobOutcome>{
 const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),10500);
 try{
  const res=await fetch('https://places.googleapis.com/v1/places:searchNearby',{
   method:'POST',signal:ctrl.signal,cache:'no-store',
   headers:{'Content-Type':'application/json','X-Goog-Api-Key':key,
    'X-Goog-FieldMask':'places.id,places.location,places.displayName'},
   body:JSON.stringify({includedTypes:job.types,rankPreference:'DISTANCE',maxResultCount:20,
    locationRestriction:{circle:{center:{
     latitude:job.center.lat,longitude:job.center.lon},radius:job.radiusMeters}}})
  });
  if(!res.ok)return {ok:false,kind:job.kind,pois:[],coverage:[],error:'Google Places HTTP '+res.status};
  const data=await res.json() as unknown;
  const parsed=normalizeNearbyGooglePlaces(data,job);
  return {ok:true,kind:job.kind,pois:parsed.pois,coverage:[parsed.zone]};
 }catch(e){
  return {ok:false,kind:job.kind,pois:[],coverage:[],
   error:e instanceof Error&&e.name==='AbortError'?'Google Places timed out':'Google Places network error'};
 }finally{clearTimeout(timer)}
}
export async function GET(req:NextRequest){
 if(req.nextUrl.searchParams.get('status')!=='1')return fail('Use POST with rental coordinates and selected priorities.');
 return response({source:'Google Places (New)',configured:Boolean(resolveKey()),
  enabled:process.env.GOOGLE_SPATIAL_DISABLED!=='true',maxCallsPerSearch:20,
  provider:'Google',noProviderCalls:true});
}
/** Only deliberate Find My Mova searches invoke the paid Google Places API.
 * Actual Zillow rentals form adaptive query neighborhoods. There is no office-radius cutoff.
 */
export async function POST(req:NextRequest){
 const origin=req.headers.get('origin');
 if(origin){
  try{if(new URL(origin).host!==req.nextUrl.host)return fail('Cross-origin places request not allowed.',403)}
  catch{return fail('Invalid origin.',403)}
 }
 if(process.env.GOOGLE_SPATIAL_DISABLED==='true')return response({
  status:'unavailable',source:'Google Places (New)',pois:[],coverage:[],
  requested:0,succeeded:0,failed:0,centers:0,categories:[],
  notice:'Google Places searches are temporarily disabled.'});
 const key=resolveKey();
 if(!key)return response({status:'not_configured',source:'Google Places (New)',pois:[],
  coverage:[],requested:0,succeeded:0,failed:0,centers:0,categories:[],
  notice:'No server-side Google Places key configured; trying existing Google Maps browser key.'});
 let body:Body;
 try{body=await req.json() as Body}catch{return fail('Valid JSON required')}
 const points=safePoints(body.rentals);
 const kinds=Array.isArray(body.kinds)?body.kinds.filter(k=>typeof k==='string').slice(0,5):[];
 if(!points.length)return fail('Rental locations required');
 const jobs=planGoogleSpatialQueries(points,kinds as AmenityKind[]);
 if(!jobs.length)return response({status:'not_needed',source:'Google Places (New)',pois:[],
  coverage:[],requested:0,succeeded:0,failed:0,centers:0,categories:[],
  notice:'No Google place categories requested.'});
 const done:JobOutcome[]=[];
 // Small concurrency protects Workers runtime and avoids uncontrolled bursts.
 for(let i=0;i<jobs.length;i+=5){
  const group=await Promise.all(jobs.slice(i,i+5).map(j=>queryGoogle(j,key)));
  done.push(...group);
 }
 const successes=done.filter(x=>x.ok),failure=done.filter(x=>!x.ok);
 const pois=dedupeGooglePoints(successes.flatMap(x=>x.pois));
 const coverage=successes.flatMap(x=>x.coverage);
 const status=successes.length===jobs.length?'live':successes.length?'partial':'unavailable';
 const errors=[...new Set(failure.map(x=>x.error||'Unknown Google Places error'))].slice(0,4);
 return response({status,source:'Google Places (New)',pois,coverage,
  requested:jobs.length,succeeded:successes.length,failed:failure.length,
  centers:new Set(jobs.map(j=>j.center.lat+','+j.center.lon)).size,
  categories:[...new Set(jobs.map(j=>j.kind))],errors,
  notice:successes.length?
   'Google Places returned '+pois.length+' distinct mapped places. Max 20 per search area/category; results are sampled, not a complete census.':
   'Google Places returned no successful responses. '+errors.join(' · ')});
}
