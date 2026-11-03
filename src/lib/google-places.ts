import type {GeocodeResult} from './types';
import {isCoordinate} from './net';
type RecordValue=Record<string,unknown>;
const key=()=>process.env.GOOGLE_MAPS_SERVER_API_KEY||'';
export function hasGooglePlaces(){return Boolean(key())}
export async function googleSuggest(q:string,kind:'city'|'address'):Promise<GeocodeResult[]>{
 if(!hasGooglePlaces())return [];
 const ctl=new AbortController(),timer=setTimeout(()=>ctl.abort(),8000);
 try{
  const body={input:q,includedRegionCodes:['us'],...(kind==='city'?{includedPrimaryTypes:['(cities)']}:{}),languageCode:'en'};
  const resp=await fetch('https://places.googleapis.com/v1/places:autocomplete',{method:'POST',cache:'no-store',signal:ctl.signal,headers:{'Content-Type':'application/json','X-Goog-Api-Key':key(),'X-Goog-FieldMask':'suggestions.placePrediction.placeId,suggestions.placePrediction.text.text'},body:JSON.stringify(body)});
  if(!resp.ok)throw Error('Google Places suggestions unavailable');
  const result=await resp.json() as {suggestions?:Array<{placePrediction?:{placeId?:string;text?:{text?:string}}}>};
  return (result.suggestions||[]).slice(0,6).flatMap(x=>{
   const id=x.placePrediction?.placeId||'',label=x.placePrediction?.text?.text||'';
   if(!/^[A-Za-z0-9_-]{5,180}$/.test(id)||!label)return [];
   return [{lat:0,lon:0,label,placeId:id}];
  });
 }finally{clearTimeout(timer)}
}
export async function googleGeocode(input:{q?:string;placeId?:string}):Promise<GeocodeResult|null>{
 if(!hasGooglePlaces())return null;
 const url=new URL('https://maps.googleapis.com/maps/api/geocode/json');
 const placeId=(input.placeId||'').trim();
 if(placeId&&!/^[A-Za-z0-9_-]{5,180}$/.test(placeId))throw Error('Invalid place identifier');
 if(placeId)url.searchParams.set('place_id',placeId);
 else if(input.q)url.searchParams.set('address',input.q);
 else return null;
 url.searchParams.set('key',key());
 const ctl=new AbortController(),timer=setTimeout(()=>ctl.abort(),9000);
 try{
  const response=await fetch(url.toString(),{cache:'no-store',signal:ctl.signal});
  if(!response.ok)throw Error('Google Geocoding service unavailable');
  const data=await response.json() as {status?:string;results?:Array<{formatted_address?:string;geometry?:{location?:{lat:number;lng:number}};address_components?:Array<{long_name:string;short_name:string;types:string[]}>}>};
  const x=data.results?.[0];if(!x||!isCoordinate(x.geometry?.location?.lat??NaN,x.geometry?.location?.lng??NaN))return null;
  const comp=(type:string,short=false)=>x.address_components?.find(c=>c.types.includes(type))?.[short?'short_name':'long_name']||'';
  return {lat:x.geometry!.location!.lat,lon:x.geometry!.location!.lng,label:x.formatted_address||input.q||'Selected location',city:comp('locality')||comp('sublocality')||comp('administrative_area_level_2'),region:comp('administrative_area_level_1'),regionCode:comp('administrative_area_level_1',true),country:comp('country',true)};
 }finally{clearTimeout(timer)}
}

/** Resolve only a city after the visitor explicitly permits browser location. */
export async function googleReverseCity(lat:number,lon:number):Promise<GeocodeResult|null>{
 if(!hasGooglePlaces()||!isCoordinate(lat,lon))return null;
 const u=new URL('https://maps.googleapis.com/maps/api/geocode/json');
 u.searchParams.set('latlng',lat+','+lon);
 u.searchParams.set('result_type','locality|administrative_area_level_2');
 u.searchParams.set('key',key());
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),9000);
 try{
  const response=await fetch(u.toString(),{cache:'no-store',signal:controller.signal});
  if(!response.ok)throw Error('Google reverse geocoding unavailable');
  const data=await response.json() as {results?:Array<{place_id?:string;address_components?:Array<{types:string[];long_name:string;short_name:string}>}>};
  const first=data.results?.[0];if(!first)return null;
  const comp=(kind:string,short=false)=>first.address_components?.find(x=>x.types.includes(kind))?.[short?'short_name':'long_name']||'';
  const city=comp('locality')||comp('administrative_area_level_2'),region=comp('administrative_area_level_1');
  if(!city)return null;
  return {lat,lon,city,region,regionCode:comp('administrative_area_level_1',true),country:comp('country',true)||'US',
   label:[city,region].filter(Boolean).join(', '),placeId:first.place_id};
 }finally{clearTimeout(timer)}
}
