import {NextRequest,NextResponse} from "next/server";
import {cached,fail,isCoordinate} from "@/lib/net";
import type {RouteResult,TravelMode} from "@/lib/types";
export const runtime="nodejs";
export async function GET(req:NextRequest){
  const p=req.nextUrl.searchParams,lat=Number(p.get("lat")),lon=Number(p.get("lon")),workLat=Number(p.get("workLat")),workLon=Number(p.get("workLon"));
  if(!["lat","lon","workLat","workLon"].every(k=>p.has(k))||!isCoordinate(lat,lon)||!isCoordinate(workLat,workLon))return fail("Both route coordinates are required.");
  const mode=p.get("mode")||"DRIVE";
  if(!["DRIVE","TRANSIT","WALK","BICYCLE"].includes(mode))return fail("Unsupported travel mode.");
  const routeKey=process.env.GOOGLE_ROUTES_API_KEY||process.env.GOOGLE_MAPS_SERVER_API_KEY;
  if(!routeKey)return NextResponse.json({configured:false,minutes:null,distanceKm:null,source:"None",warning:"Connect GOOGLE_ROUTES_API_KEY to show road/transit travel time. The map distance is straight-line only."} satisfies RouteResult&{configured:boolean});
  const body={origin:{location:{latLng:{latitude:lat,longitude:lon}}},destination:{location:{latLng:{latitude:workLat,longitude:workLon}}},travelMode:mode as TravelMode,languageCode:"en-US",units:"METRIC"};
  try{
    const result=await cached(`route:${lat.toFixed(4)}:${lon.toFixed(4)}:${workLat.toFixed(4)}:${workLon.toFixed(4)}:${mode}`,30*60*1000,async()=>{
      const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),12000);
      try{
        const r=await fetch("https://routes.googleapis.com/directions/v2:computeRoutes",{method:"POST",headers:{"Content-Type":"application/json","X-Goog-Api-Key":routeKey,"X-Goog-FieldMask":"routes.duration,routes.distanceMeters"},body:JSON.stringify(body),signal:ctrl.signal,cache:"no-store"});if(!r.ok)throw new Error(`Google Routes ${r.status}`);return r.json()
      } finally{clearTimeout(timer)}
    }) as {routes?:Array<{duration?:string;distanceMeters?:number}>};
    const first=result.routes?.[0];if(!first)return NextResponse.json({configured:true,minutes:null,distanceKm:null,source:"Google Routes",warning:"No route found for this mode."});
    return NextResponse.json({configured:true,minutes:Math.round(Number((first.duration||"0s").replace("s",""))/60),distanceKm:Math.round((first.distanceMeters||0)/100)/10,source:"Google Routes"},{headers:{"Cache-Control":"public,max-age=900"}});
  }catch{return fail("Google Routes could not calculate this journey. Check API permissions or quota.",502)}
}
