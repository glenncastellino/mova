import {NextRequest,NextResponse} from 'next/server';
import {cached,fail,requestJson} from '@/lib/net';
import type {GeocodeResult} from '@/lib/types';
import {hasGooglePlaces,googleSuggest} from '@/lib/google-places';
export const runtime='nodejs';
// Geoapify provides an app-ready service with free-tier quotas; Photon is a fair-use public demo for local testing only.
export async function GET(req:NextRequest){
 const p=req.nextUrl.searchParams,q=(p.get('q')||'').trim().slice(0,160),kind=p.get('kind')==='city'?'city':'address';
 if(q.length<3)return NextResponse.json({results:[],source:'none'});
 try{
  let results:GeocodeResult[]=[];let source='';
  if(hasGooglePlaces()){
   source='Google Places';results=await cached('ac:google:'+kind+':'+q.toLowerCase(),3*60_000,()=>googleSuggest(q,kind));
  }else if(process.env.GEOAPIFY_API_KEY){
   source='Geoapify';const url=new URL('https://api.geoapify.com/v1/geocode/autocomplete');
   url.searchParams.set('text',q);url.searchParams.set('type',kind==='city'?'city':'amenity');
   // An address-autocomplete query should permit street/building addresses; omit type restriction there.
   if(kind!=='city')url.searchParams.delete('type');
   url.searchParams.set('format','json');url.searchParams.set('filter','countrycode:us');url.searchParams.set('limit','6');url.searchParams.set('apiKey',process.env.GEOAPIFY_API_KEY);
   const d=await cached(`ac:g:${kind}:${q.toLowerCase()}`,3*60_000,()=>requestJson(url.toString(),{},7500)) as {results?:Array<Record<string,unknown>>};
   results=(d.results||[]).map(x=>({lat:Number(x.lat),lon:Number(x.lon),label:String(x.formatted||x.address_line1||q),city:String(x.city||''),region:String(x.state||''),regionCode:String(x.state_code||''),country:String(x.country_code||'us')}));
  }else{
   source='Photon (public demo)';const url=new URL('https://photon.komoot.io/api');
   url.searchParams.set('q',q);url.searchParams.set('limit','6');url.searchParams.set('lang','en');
   const d=await cached(`ac:p:${kind}:${q.toLowerCase()}`,6*60_000,()=>requestJson(url.toString(),{'User-Agent':'MovaPrototype/0.3'},8000)) as {features?:Array<{geometry:{coordinates:number[]};properties:Record<string,unknown>}>};
   results=(d.features||[]).filter(x=>kind!=='city'||['city','town','village','municipality','district','county'].includes(String(x.properties.type||''))).map(x=>{
    const t=x.properties;return {lon:Number(x.geometry.coordinates[0]),lat:Number(x.geometry.coordinates[1]),label:[t.name,t.street,t.housenumber,t.city,t.state].filter(Boolean).filter((v,i,arr)=>arr.indexOf(v)===i).join(', '),city:String(t.city||t.name||''),region:String(t.state||''),country:String(t.country||'')};
   });
   if(kind==='city'&&!results.length){results=(d.features||[]).slice(0,4).map(x=>({lon:Number(x.geometry.coordinates[0]),lat:Number(x.geometry.coordinates[1]),label:[x.properties.name,x.properties.state].filter(Boolean).join(', '),city:String(x.properties.name||''),region:String(x.properties.state||'')}))}
  }
  return NextResponse.json({results:results.filter(x=>Number.isFinite(x.lat)&&Number.isFinite(x.lon)&&Math.abs(x.lat)<=90&&Math.abs(x.lon)<=180),source},{headers:{'Cache-Control':'public,max-age=180'}});
 }catch{return fail('Location suggestions are temporarily unavailable. You can still enter a complete city/address.',503)}
}
