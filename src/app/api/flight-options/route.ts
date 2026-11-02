import {NextRequest,NextResponse} from 'next/server';
import {validIata} from '@/lib/airports';
import {fail,cached} from '@/lib/net';
import {iso,validReturn} from '@/lib/airfare';
import {validFlightClass} from '@/lib/flight-settings';
import {normalizeFlightOptions} from '@/lib/searchapi-details';
export const runtime='nodejs';
/** A second, strictly optional SearchAPI call for real itineraries on one selected day. */
export async function GET(req:NextRequest){
 const p=req.nextUrl.searchParams;
 const origin=(p.get('origin')||'').toUpperCase(),destination=(p.get('destination')||'').toUpperCase();
 const date=p.get('date')||'',trip=p.get('trip')==='roundtrip'?'roundtrip':'oneway',returnDate=p.get('return')||'';
 const travelClass=p.get('class')||'economy';
 if(!validIata(origin)||!validIata(destination)||origin===destination||!iso(date)||date<new Date().toISOString().slice(0,10))return fail('Choose different airports and a future departure date.');
 if(trip==='roundtrip'&&!validReturn(returnDate,date))return fail('Choose a valid return date after departure.');
 if(!validFlightClass(travelClass))return fail('Choose a valid flight cabin class.');
 const key=process.env.SEARCHAPI_API_KEY;
 if(!key)return NextResponse.json({configured:false,retryable:true,offers:[],notice:'Flight search is not connected yet. Set SEARCHAPI_API_KEY in Cloudflare Worker runtime secrets.'},{headers:{'Cache-Control':'no-store'}});
 const cacheKey=['searchapi-detail-v2-cabin',origin,destination,date,trip,returnDate,travelClass,'one-adult'].join(':');
 try{
  const raw=await cached(cacheKey,60*60_000,async()=>{
   const url=new URL('https://www.searchapi.io/api/v1/search');
   const args={engine:'google_flights',flight_type:trip==='roundtrip'?'round_trip':'one_way',
    departure_id:origin,arrival_id:destination,outbound_date:date,
    ...(trip==='roundtrip'?{return_date:returnDate}:{}),
    adults:'1',children:'0',currency:'USD',travel_class:travelClass,hl:'en',gl:'us',sort_by:'price'};
   for(const [k,v] of Object.entries(args))url.searchParams.set(k,v);
   const ctl=new AbortController(),timer=setTimeout(()=>ctl.abort(),25000);
   try{
    const resp=await fetch(url.toString(),{headers:{Authorization:'Bearer '+key,Accept:'application/json'},cache:'no-store',signal:ctl.signal});
    if(!resp.ok)throw Error('Provider request failed');
    const data=await resp.json() as {error?:unknown;search_metadata?:{status?:string}};
    if(data.error||data.search_metadata?.status&&data.search_metadata.status!=='Success')throw Error('Provider returned an error');
    return data;
   }finally{clearTimeout(timer)}
  });
  const offers=normalizeFlightOptions(raw);
  return NextResponse.json({configured:true,priceBasis:'one_adult',source:'SearchAPI / Google Flights',offers,
   notice:offers.length?'Prices for one adult ticket. Displayed routes and prices are search results, not confirmed reservations.':'No flight itineraries returned for this date; try another date or external search.'},{headers:{'Cache-Control':'no-store'}});
 }catch{
  return NextResponse.json({configured:true,retryable:true,priceBasis:'one_adult',source:'SearchAPI / Google Flights',offers:[],
   notice:'Flight options temporarily unavailable or search credits exhausted. Try another date or external search.'},{headers:{'Cache-Control':'no-store'}});
 }
}
