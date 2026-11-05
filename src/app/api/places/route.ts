import {NextRequest,NextResponse} from 'next/server';
import {fail,isCoordinate,safeNumber} from '@/lib/net';
import type {Place} from '@/lib/types';
import {getGooglePlaceTypes} from '@/lib/places-taxonomy';

export const runtime='nodejs';
/** Google Maps Places (New) is the only MOVA places provider.
 * Never falls back to any different third-party data provider.
 */
export async function GET(req:NextRequest){
 const p=req.nextUrl.searchParams,kind=p.get('kind')||'grocery',
  lat=Number(p.get('lat')),lon=Number(p.get('lon'));
 const types=getGooglePlaceTypes(kind);
 if(!types?.length)return fail('Unsupported Google Places category.');
 if(!p.has('lat')||!p.has('lon')||!isCoordinate(lat,lon))return fail('Valid coordinates required.');
 const radius=Math.round(safeNumber(p.get('radius'),300,10000,1700));
 const key=process.env.GOOGLE_PLACES_API_KEY||process.env.GOOGLE_MAPS_SERVER_API_KEY||
  process.env.GOOGLE_ROUTES_API_KEY;
 if(!key)return fail('Google Places server key not configured. Set GOOGLE_MAPS_SERVER_API_KEY for Nearby Places.',503,
  {code:'GOOGLE_PLACES_NOT_CONFIGURED',source:'Google Places (New)'});
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),10000);
 try{
  const r=await fetch('https://places.googleapis.com/v1/places:searchNearby',{
   method:'POST',cache:'no-store',signal:controller.signal,
   headers:{'Content-Type':'application/json','X-Goog-Api-Key':key,
    'X-Goog-FieldMask':'places.id,places.displayName,places.location,places.formattedAddress'},
   body:JSON.stringify({includedTypes:types,maxResultCount:20,rankPreference:'DISTANCE',
    locationRestriction:{circle:{center:{latitude:lat,longitude:lon},radius}}})
  });
  if(!r.ok)return fail('Google Places search returned HTTP '+r.status+'. Verify Places API (New) key permissions, quota and billing.',503,
   {code:'GOOGLE_PLACES_UPSTREAM',source:'Google Places (New)'});
  const data=await r.json() as {places?:Array<{id?:string;displayName?:{text?:string};
   location?:{latitude:number;longitude:number};formattedAddress?:string}>};
  const results:Place[]=(data.places||[]).filter(x=>x.displayName?.text&&x.location&&
   isCoordinate(x.location.latitude,x.location.longitude)).map(x=>({
    id:x.id||'',name:x.displayName!.text!,kind,lat:x.location!.latitude,lon:x.location!.longitude,
    address:x.formattedAddress,
    website:'https://www.google.com/maps/search/?'+new URLSearchParams({
     api:'1',query:x.displayName!.text!+' '+(x.formattedAddress||''),query_place_id:x.id||''
    }).toString()
   }));
  return NextResponse.json({source:'Google Places (New)',status:'live',results,kind},
   {headers:{'Cache-Control':'no-store'}});
 }catch(e){
  return fail(e instanceof Error&&e.name==='AbortError'?
   'Google Places timed out.':'Google Places is unavailable. Check the enabled Places API and billing.',503,
   {code:'GOOGLE_PLACES_UPSTREAM',source:'Google Places (New)'});
 }finally{clearTimeout(timer)}
}
