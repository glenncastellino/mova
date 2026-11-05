import {NextRequest,NextResponse} from 'next/server';
import {cached,fail,isCoordinate} from '@/lib/net';
export const runtime='nodejs';
type Point={id:string;lat:number;lon:number};
const valid=(p:Point)=>typeof p.id==='string'&&p.id.length<=100&&isCoordinate(p.lat,p.lon);
type MatrixItem={originIndex?:number;destinationIndex?:number;duration?:string;distanceMeters?:number;
 status?:{code?:number;message?:string};condition?:string};

/**
 * Optional, explicitly user-triggered matrix: 1 destination, up to 12
 * origins. Google bills one matrix element per route; never call on page load.
 * No coordinates or route histories are stored in a database.
 */
export async function POST(req:NextRequest){
 let body:{rentals?:Point[];office?:{lat:number;lon:number}}={};
 try{body=await req.json()}catch{return fail('Valid JSON is required',400)}
 const office=body.office;
 if(!office||!isCoordinate(office.lat,office.lon))return fail('Valid workplace coordinates required.',400);
 const raw=Array.isArray(body.rentals)?body.rentals:[];
 if(raw.length<1||raw.length>12||raw.some(p=>!p||!valid(p)))return fail('Choose 1 to 12 valid rental locations.',400);
 const points=[...new Map(raw.map(p=>[p.id,p])).values()];
 const key=process.env.GOOGLE_ROUTES_API_KEY||process.env.GOOGLE_MAPS_SERVER_API_KEY;
 if(!key)return fail('Google Routes is not configured for this project.',503,{code:'ROUTES_NOT_CONFIGURED'});
 const cacheKey='route-matrix:v1:'+JSON.stringify({office,points});
 try{
  const results=await cached(cacheKey,20*60*1000,async()=>{
   const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),20000);
   try{
    const response=await fetch('https://routes.googleapis.com/distanceMatrix/v2:computeRouteMatrix',{
     method:'POST',cache:'no-store',signal:controller.signal,
     headers:{'Content-Type':'application/json','X-Goog-Api-Key':key,
      'X-Goog-FieldMask':'originIndex,destinationIndex,status,condition,duration,distanceMeters'},
     body:JSON.stringify({origins:points.map(p=>({waypoint:{location:{latLng:{latitude:p.lat,longitude:p.lon}}}})),
      destinations:[{waypoint:{location:{latLng:{latitude:office.lat,longitude:office.lon}}}}],
      travelMode:'DRIVE',units:'METRIC'})
    });
    if(!response.ok)throw Error('Google Routes matrix HTTP '+response.status);
    const json=await response.json() as MatrixItem[];
    if(!Array.isArray(json))throw Error('Unexpected Google Routes matrix response');
    const output:Record<string,{minutes:number;distanceKm:number|null}>={};
    for(const element of json){
     const i=element.originIndex;
     if(typeof i!=='number'||i<0||i>=points.length||element.condition!=='ROUTE_EXISTS'||(element.status?.code||0)!==0)continue;
     const seconds=Number((element.duration||'').replace(/s$/,''));
     if(!Number.isFinite(seconds)||seconds<0)continue;
     output[points[i].id]={minutes:Math.round(seconds/60),distanceKm:
      typeof element.distanceMeters==='number'?Math.round(element.distanceMeters/100)/10:null};
    }
    return output;
   }finally{clearTimeout(timer)}
  });
  return NextResponse.json({status:Object.keys(results).length?'live':'unavailable',
   source:'Google Routes Matrix',routes:results,requested:points.length,
   measured:Object.keys(results).length,notice:'Driving duration is a point-in-time estimate; traffic and departure time may change.'},
   {headers:{'Cache-Control':'no-store'}});
 }catch{
  return fail('Google driving-time measurement is unavailable; distance proxy is still shown.',502,
   {code:'GOOGLE_ROUTES_MATRIX_UPSTREAM'});
 }
}
