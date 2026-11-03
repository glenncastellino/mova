import {NextRequest,NextResponse} from 'next/server';
import {fail,isCoordinate} from '@/lib/net';
import {cityLocation} from '@/lib/origin';
import {hasGooglePlaces,googleReverseCity} from '@/lib/google-places';
export const runtime='nodejs';

// Called ONLY after the visitor clicks "Use my current location". No raw GPS logging or caching.
async function getJson(url:string,headers:Record<string,string>={}):Promise<unknown>{
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),11000);
 try{
  const resp=await fetch(url,{headers,signal:controller.signal,cache:'no-store'});
  if(!resp.ok)throw Error('Reverse geocoding service error');
  return await resp.json();
 }finally{clearTimeout(timer)}
}
type ProviderRecord=Record<string,unknown>;
export async function POST(req:NextRequest){
 let input:unknown;
 try{input=await req.json()}catch{return fail('Invalid coordinates.')}
 const data=input as {lat?:unknown;lon?:unknown}|null;
 const lat=data&&typeof data.lat==='number'?data.lat:NaN;
 const lon=data&&typeof data.lon==='number'?data.lon:NaN;
 if(!isCoordinate(lat,lon))return fail('Invalid coordinates.');
 if(!process.env.GEOAPIFY_API_KEY&&!hasGooglePlaces()&&process.env.REQUIRE_GEOCODING_KEY==='1')return fail('Location detection is not configured; enter the city manually.',503);
 try{
  let city:ReturnType<typeof cityLocation>=null;
  if(hasGooglePlaces()){
   city=await googleReverseCity(lat,lon);
  }else if(process.env.GEOAPIFY_API_KEY){
   const url=new URL('https://api.geoapify.com/v1/geocode/reverse');
   url.searchParams.set('lat',String(lat));url.searchParams.set('lon',String(lon));url.searchParams.set('type','city');url.searchParams.set('format','json');url.searchParams.set('apiKey',process.env.GEOAPIFY_API_KEY);
   const response=await getJson(url.toString()) as {results?:ProviderRecord[]};
   const item=response.results?.[0];
   if(item)city=cityLocation({lat:item.lat,lon:item.lon,city:item.city||item.town||item.village||item.county,region:item.state,regionCode:item.state_code,country:item.country_code});
  }else{
   // Fair-use public fallback is for a prototype; use configured provider for production traffic.
   const url=new URL('https://nominatim.openstreetmap.org/reverse');
   url.searchParams.set('lat',String(lat));url.searchParams.set('lon',String(lon));url.searchParams.set('format','jsonv2');url.searchParams.set('zoom','10');url.searchParams.set('addressdetails','1');
   const email=process.env.NOMINATIM_CONTACT_EMAIL;
   if(email)url.searchParams.set('email',email);
   const item=await getJson(url.toString(),{'User-Agent':'MovaPrototype/0.3'+(email?' (contact: '+email+')':''),'Accept':'application/json'}) as {lat?:string;lon?:string;address?:ProviderRecord};
   const address=item.address||{};
   city=cityLocation({lat:item.lat,lon:item.lon,city:address.city||address.town||address.village||address.municipality||address.county,region:address.state,regionCode:address['ISO3166-2-lvl4'],country:address.country_code});
  }
  if(!city)return fail('Unable to identify a nearby city. Enter it manually.',404);
  return NextResponse.json({result:city},{headers:{'Cache-Control':'no-store'}});
 }catch{return fail('City lookup is unavailable. Enter the departure city manually.',503)}
}
