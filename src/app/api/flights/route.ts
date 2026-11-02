import {NextRequest,NextResponse} from 'next/server';
import {validIata} from '@/lib/airports';
import {fail,cached} from '@/lib/net';
import {iso,validReturn} from '@/lib/airfare';
import {validFlightClass} from '@/lib/flight-settings';
import {normalizeFlightCalendar,plusDays} from '@/lib/searchapi-calendar';
export const runtime='nodejs';

/** One optional query covers 4 days, never one search per tile. */
export async function GET(req:NextRequest){
 const p=req.nextUrl.searchParams;
 const origin=(p.get('origin')||'').toUpperCase(),destination=(p.get('destination')||'').toUpperCase();
 const date=p.get('date')||'',returnDate=p.get('return')||'',trip=p.get('trip')==='roundtrip'?'roundtrip':'oneway';
 const travelClass=p.get('class')||'economy';
 const adults=Number(p.get('adults')??1),children=Number(p.get('children')??0);
 if(!validIata(origin)||!validIata(destination)||origin===destination||!iso(date)||date<new Date().toISOString().slice(0,10))
  return fail('Choose different valid airports and a future travel date.');
 if(trip==='roundtrip'&&!validReturn(returnDate,date))return fail('Choose a return date after departure.');
 if(!Number.isInteger(adults)||adults<1||adults>9||!Number.isInteger(children)||children<0||children>9||adults+children>9)
  return fail('Enter 1–9 travelers, with at least one adult.');
 if(!validFlightClass(travelClass))return fail('Choose a valid flight cabin class.');
 const key=process.env.SEARCHAPI_API_KEY;
 if(!key)return NextResponse.json({configured:false,priceBasis:'one_adult',source:'SearchAPI / Google Flights',fares:[],notice:'Connect SEARCHAPI_API_KEY as a Cloudflare runtime secret to retrieve fares.'},{headers:{'Cache-Control':'no-store'}});
 const end=plusDays(date,3);
 const queryKey=['searchapi-calendar-v4-cabin',origin,destination,date,end,trip,returnDate,travelClass,'one-adult'].join(':');
 try{
  const raw=await cached(queryKey,2*60*60_000,async()=>{
   const url=new URL('https://www.searchapi.io/api/v1/search');
   const params={engine:'google_flights_calendar',departure_id:origin,arrival_id:destination,flight_type:trip==='roundtrip'?'round_trip':'one_way',
    outbound_date:date,outbound_date_start:date,outbound_date_end:end,travel_class:travelClass,
    ...(trip==='roundtrip'?{return_date:returnDate,return_date_start:returnDate,return_date_end:returnDate}:{}),
    adults:'1',children:'0',currency:'USD',hl:'en',gl:'us'};
   for(const [k,v] of Object.entries(params))url.searchParams.set(k,v);
   const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),28000);
   try{
    const resp=await fetch(url.toString(),{headers:{Authorization:'Bearer '+key,Accept:'application/json'},signal:controller.signal,cache:'no-store'});
    if(!resp.ok)throw Error('SearchAPI HTTP '+resp.status);
    const data=await resp.json() as {error?:unknown;search_metadata?:{status?:string}};
    if(data.error||data.search_metadata?.status&&data.search_metadata.status!=='Success')throw Error('SearchAPI failed to return calendar data');
    if(!Array.isArray((data as {calendar?:unknown}).calendar))throw Error('SearchAPI returned no calendar');
    return data;
   }finally{clearTimeout(timer)}
  });
  const normalized=normalizeFlightCalendar(raw,date,4,trip==='roundtrip'?returnDate:undefined);
  return NextResponse.json({configured:true,source:'SearchAPI / Google Flights',...normalized,fares:normalized.fares,
   priceBasis:'one_adult',group:{adults:1,children:0},notice:normalized.fares.length
   ?'Google Flights calendar starting price per adult ticket. No traveler multiplication; child fares, baggage and checkout price may differ.'
   :'No matching fare dates were returned. Try another date or use external flight search.'},{headers:{'Cache-Control':'no-store'}});
 }catch{
  return NextResponse.json({configured:true,priceBasis:'one_adult',source:'SearchAPI / Google Flights',fares:[],notice:'Google Flights calendar request could not be completed (provider error, timeout or quota). Use external flight search.'},{headers:{'Cache-Control':'no-store'}});
 }
}
