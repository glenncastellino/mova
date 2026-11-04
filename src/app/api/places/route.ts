import {NextRequest,NextResponse} from "next/server";
import {cached,fail,isCoordinate,safeNumber} from "@/lib/net";
import type {Place} from "@/lib/types";
import {getGooglePlaceTypes} from '@/lib/places-taxonomy';
export const runtime="nodejs";
const FILTERS:Record<string,string>={
  grocery:'["shop"~"^(supermarket|convenience|greengrocer)$"]',
  cafe:'["amenity"~"^(cafe|restaurant)$"]',
  gym:'["leisure"~"^(fitness_centre|sports_centre)$"]',
  pharmacy:'["amenity"="pharmacy"]',
  parks:'["leisure"="park"]',
  social:'["amenity"~"^(community_centre|arts_centre|library)$"]',
  hotel:'["tourism"~"^(hotel|motel|hostel|guest_house|apartment)$"]',
  storage:'["shop"="storage_rental"]',
  childcare:'["amenity"="kindergarten"]',
  school:'["amenity"="school"]',
  playground:'["leisure"="playground"]',
  apartments:'["building"="apartments"]',
  transit:'["public_transport"~"^(station|platform|stop_position)$"]',
  healthcare:'["amenity"~"^(hospital|clinic|doctors|pharmacy)$"]',
  food:'["amenity"~"^(restaurant|cafe)$"]',
  nightlife:'["amenity"~"^(bar|nightclub|cinema)$"]',
  schools:'["amenity"~"^(school|kindergarten)$"]',
  fitness:'["leisure"~"^(fitness_centre|sports_centre)$"]',
  community:'["amenity"~"^(community_centre|library)$"]',
  pet_services:'["amenity"="veterinary"]'
};
const ENDPOINTS=["https://overpass.kumi.systems/api/interpreter","https://overpass-api.de/api/interpreter"];
export async function GET(req:NextRequest){
  const p=req.nextUrl.searchParams,kind=p.get("kind")||"grocery",lat=Number(p.get("lat")),lon=Number(p.get("lon"));
  if(!FILTERS[kind])return fail("Invalid nearby-place category.");
  if(!p.has("lat")||!p.has("lon")||!isCoordinate(lat,lon))return fail("Valid coordinates required.");
  const radius=Math.round(safeNumber(p.get("radius"),300,10000,1700));
  const googleTypes=getGooglePlaceTypes(kind);
  // The browser never receives the server-only API credential.
  if(process.env.GOOGLE_MAPS_SERVER_API_KEY&&googleTypes)try{
   const list=await cached('poi:google:'+kind+':'+lat.toFixed(3)+':'+lon.toFixed(3)+':'+radius,60*60*1000,async()=>{
    const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),9000);
    try{
     const resp=await fetch('https://places.googleapis.com/v1/places:searchNearby',{method:'POST',headers:{'Content-Type':'application/json','X-Goog-Api-Key':process.env.GOOGLE_MAPS_SERVER_API_KEY!,'X-Goog-FieldMask':'places.id,places.displayName,places.location,places.formattedAddress'},body:JSON.stringify({includedTypes:googleTypes,maxResultCount:20,locationRestriction:{circle:{center:{latitude:lat,longitude:lon},radius}}}),signal:ctrl.signal,cache:'no-store'});
     if(!resp.ok)throw Error('Google nearby search failed');
     return await resp.json() as {places?:Array<{id?:string;displayName?:{text?:string};location?:{latitude:number;longitude:number};formattedAddress?:string}>};
    }finally{clearTimeout(timer)}
   });
   const results:Place[]=(list.places||[]).filter(x=>x.displayName?.text&&x.location&&isCoordinate(x.location.latitude,x.location.longitude)).map(x=>({id:x.id||'',name:x.displayName!.text!,kind,lat:x.location!.latitude,lon:x.location!.longitude,address:x.formattedAddress,website:'https://www.google.com/maps/search/?'+new URLSearchParams({api:'1',query:x.displayName!.text!+' '+(x.formattedAddress||''),query_place_id:x.id||''}).toString()}));
   return NextResponse.json({source:'Google Places',status:'live',results,kind},{headers:{'Cache-Control':'public,max-age=900'}});
  }catch{return fail('Google Places is temporarily unavailable. Check the enabled Places API, quota or key restrictions.',503,{code:'GOOGLE_PLACES_UNAVAILABLE'})}
  const query=`[out:json][timeout:16];(nwr(around:${radius},${lat.toFixed(5)},${lon.toFixed(5)})${FILTERS[kind]};);out center 60;`;
  try{
    const raw=await cached(`poi:${kind}:${lat.toFixed(3)}:${lon.toFixed(3)}:${radius}`,60*60*1000,async()=>{
      let lastError:unknown;
      for(const endpoint of ENDPOINTS){
        try{
          const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),17000);
          try{const r=await fetch(endpoint,{method:"POST",body:new URLSearchParams({data:query}),headers:{"Content-Type":"application/x-www-form-urlencoded","User-Agent":"Mova-open-source/0.2"},signal:ctrl.signal,cache:"no-store"});if(!r.ok)throw new Error(`Upstream ${r.status}`);return await r.json()}finally{clearTimeout(timer)}
        }catch(e){lastError=e}
      }
      throw lastError;
    }) as {elements?:Array<{type:string;id:number;lat?:number;lon?:number;center?:{lat:number;lon:number};tags?:Record<string,string>}>};
    const results:Place[]=(raw.elements||[]).filter(x=>x.tags?.name).map(x=>({id:`${x.type}/${x.id}`,lat:Number(x.lat??x.center?.lat),lon:Number(x.lon??x.center?.lon),name:String(x.tags?.name||""),kind,address:[x.tags?.["addr:housenumber"],x.tags?.["addr:street"]].filter(Boolean).join(" ")||undefined,website:x.tags?.website||x.tags?.["contact:website"]||undefined})).filter(x=>isCoordinate(x.lat,x.lon)).slice(0,30);
    return NextResponse.json({source:"OpenStreetMap contributors via Overpass",status:"live",results,kind},{headers:{"Cache-Control":"public,max-age=3600"}});
  }catch{return fail("Nearby-place provider is busy. Try again later or open the area on the map.",503,{code:"POI_UPSTREAM"})}
}
