import {NextRequest,NextResponse} from "next/server";
import {cached,fail,isCoordinate,safeNumber} from "@/lib/net";
import type {Place} from "@/lib/types";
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
  playground:'["leisure"="playground"]'
};
const ENDPOINTS=["https://overpass.kumi.systems/api/interpreter","https://overpass-api.de/api/interpreter"];
export async function GET(req:NextRequest){
  const p=req.nextUrl.searchParams,kind=p.get("kind")||"grocery",lat=Number(p.get("lat")),lon=Number(p.get("lon"));
  if(!FILTERS[kind])return fail("Invalid nearby-place category.");
  if(!p.has("lat")||!p.has("lon")||!isCoordinate(lat,lon))return fail("Valid coordinates required.");
  const radius=Math.round(safeNumber(p.get("radius"),300,10000,1700));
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
