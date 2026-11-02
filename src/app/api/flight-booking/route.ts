import {NextRequest,NextResponse} from 'next/server';
import {validIata} from '@/lib/airports';
import {iso,validReturn} from '@/lib/airfare';
import {validFlightClass} from '@/lib/flight-settings';
import {cached,fail} from '@/lib/net';
import {normalizeFlightOptions} from '@/lib/searchapi-details';
export const runtime='nodejs';

type BookingOption={seller:string;price:number|null;fareType:string;fields:{name:string;value:string}[];action:string|null;notes:string[]};
type BookingRaw={book_with?:unknown;price?:unknown;fare_type?:unknown;option_title?:unknown;extensions?:unknown;
 baggage_prices?:unknown;booking_request?:{url?:unknown;post_data?:unknown};is_split_booking?:unknown};
function safeGooglePost(req:unknown):{action:string;fields:{name:string;value:string}[]}|null{
 if(!req||typeof req!=='object')return null;
 const data=req as {url?:unknown;post_data?:unknown};
 if(typeof data.url!=='string'||typeof data.post_data!=='string'||data.post_data.length>12000)return null;
 try{
  const u=new URL(data.url);
  if(u.protocol!=='https:'||u.hostname!=='www.google.com'||u.pathname!=='/travel/clk/f'||u.search||u.hash)return null;
  const vals=new URLSearchParams(data.post_data);
  const entries=[...vals.entries()].map(([name,value])=>({name,value}));
  if(entries.length===0||entries.length>20||!entries.some(x=>x.name==='u')||entries.some(x=>x.name.length>40||x.value.length>12000||!/^[a-zA-Z0-9_-]+$/.test(x.name)))return null;
  return {action:u.toString(),fields:entries};
 }catch{return null}
}
function extractBookingOptions(raw:unknown):BookingOption[]{
 const a=(raw&&typeof raw==='object'?raw:{}) as {booking_options?:unknown};
 const options=Array.isArray(a.booking_options)?a.booking_options as BookingRaw[]:[];
 return options.slice(0,8).map(o=>{
  const target=safeGooglePost(o.booking_request);
  const notes=[...(Array.isArray(o.baggage_prices)?o.baggage_prices:[]),
   ...(Array.isArray(o.extensions)?o.extensions:[])].filter((x):x is string=>typeof x==='string').slice(0,4);
  return {seller:typeof o.book_with==='string'?o.book_with:'Booking provider',
   price:typeof o.price==='number'&&Number.isFinite(o.price)?o.price:null,
   fareType:typeof o.fare_type==='string'?o.fare_type:typeof o.option_title==='string'?o.option_title:'',
   fields:target?.fields||[],action:target?.action||null,notes};
 });
}
export async function POST(req:NextRequest){
 let body:{origin?:unknown;destination?:unknown;date?:unknown;trip?:unknown;returnDate?:unknown;travelClass?:unknown;token?:unknown;kind?:unknown};
 try{body=await req.json()}catch{return fail('Invalid booking request')}
 const origin=typeof body.origin==='string'?body.origin.toUpperCase():'',destination=typeof body.destination==='string'?body.destination.toUpperCase():'';
 const date=typeof body.date==='string'?body.date:'',trip=body.trip==='roundtrip'?'roundtrip':'oneway';
 const returnDate=typeof body.returnDate==='string'?body.returnDate:'',travelClass=body.travelClass||'economy',kind=body.kind;
 const token=body.token;
 if(!validIata(origin)||!validIata(destination)||origin===destination||!iso(date)||date<new Date().toISOString().slice(0,10))
  return fail('Select valid airports and a future departure date.');
 if(trip==='roundtrip'&&!validReturn(returnDate,date))return fail('Select a valid return date.');
 if(!validFlightClass(travelClass)||typeof token!=='string'||token.length<15||token.length>8000||!/^[A-Za-z0-9+/_=-]+$/.test(token))
  return fail('Invalid selected flight.');
 if((kind!=='booking'&&kind!=='departure')||(kind==='departure'&&trip!=='roundtrip'))return fail('Invalid flight selection.');
 const key=process.env.SEARCHAPI_API_KEY;
 if(!key)return NextResponse.json({error:'Flight booking handoff not configured'},{status:503});
 try{
  const response=await cached(['flight-booking-v1',origin,destination,date,returnDate,trip,travelClass,kind,token].join('|'),15*60_000,async()=>{
   const url=new URL('https://www.searchapi.io/api/v1/search');
   const args={engine:'google_flights',flight_type:trip==='roundtrip'?'round_trip':'one_way',
    departure_id:origin,arrival_id:destination,outbound_date:date,
    ...(trip==='roundtrip'?{return_date:returnDate}:{}),
    [kind==='departure'?'departure_token':'booking_token']:token,
    adults:'1',children:'0',currency:'USD',travel_class:travelClass,hl:'en',gl:'us'};
   for(const [k,v] of Object.entries(args))url.searchParams.set(k,v);
   const ctl=new AbortController(),timer=setTimeout(()=>ctl.abort(),25000);
   try{
    const res=await fetch(url.toString(),{headers:{Authorization:'Bearer '+key,Accept:'application/json'},cache:'no-store',signal:ctl.signal});
    if(!res.ok)throw new Error('Provider HTTP '+res.status);
    const json=await res.json() as {error?:unknown};
    if(json.error)throw new Error('Provider reported unavailable itinerary');
    return json;
   }finally{clearTimeout(timer)}
  });
  if(kind==='departure'){
   return NextResponse.json({stage:'return',offers:normalizeFlightOptions(response),
    notice:'Select a return flight to continue with this round-trip itinerary.'},{headers:{'Cache-Control':'no-store'}});
  }
  return NextResponse.json({stage:'booking',options:extractBookingOptions(response),
   notice:'Booking providers can change fare and availability. Review before payment.'},{headers:{'Cache-Control':'no-store'}});
 }catch{return NextResponse.json({error:'Selected flight booking options are temporarily unavailable. Try searching directly on Google Flights.'},{status:502,headers:{'Cache-Control':'no-store'}})}
}
