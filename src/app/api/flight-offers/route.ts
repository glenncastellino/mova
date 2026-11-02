import {NextRequest,NextResponse} from 'next/server';
import {validIata} from '@/lib/airports';
import {cached,fail} from '@/lib/net';
import {iso,validReturn} from '@/lib/airfare';
import {normalizeGoogleFlights} from '@/lib/serp-flights';
export const runtime='nodejs';

/** Only the selected date is queried. Do not batch 14 requests on page load: free plan is 250 searches/month. */
export async function GET(req:NextRequest){
 const p=req.nextUrl.searchParams;
 const origin=(p.get('origin')||'').toUpperCase(),destination=(p.get('destination')||'').toUpperCase();
 const date=p.get('date')||'',returnDate=p.get('return')||'';
 const trip=p.get('trip')==='roundtrip'?'roundtrip':'oneway';
 const adults=Number(p.get('adults')??1),children=Number(p.get('children')??0);
 if(!validIata(origin)||!validIata(destination)||origin===destination||!iso(date)||date<new Date().toISOString().slice(0,10))return fail('Choose two different airports and a future departure date.');
 if(trip==='roundtrip'&&!validReturn(returnDate,date))return fail('Choose a return date after departure.');
 if(!Number.isInteger(adults)||adults<1||adults>9||!Number.isInteger(children)||children<0||children>8||adults+children>9)return fail('Use 1–9 total travelers, with at least one adult.');
 const key=process.env.SERPAPI_API_KEY;
 if(!key)return NextResponse.json({configured:false,offers:[],source:'SerpApi / Google Flights',notice:'Google Flights provider is not connected. Add SERPAPI_API_KEY as a Cloudflare runtime secret.'},{headers:{'Cache-Control':'no-store'}});
 const cacheKey=['serp-google-flights-v1',origin,destination,date,trip,returnDate,adults,children].join(':');
 try{
  const data=await cached(cacheKey,55*60_000,async()=>{
   const url=new URL('https://serpapi.com/search.json');
   const args={engine:'google_flights',departure_id:origin,arrival_id:destination,outbound_date:date,
    type:trip==='roundtrip'?'1':'2',...(trip==='roundtrip'?{return_date:returnDate}:{}),
    adults:String(adults),children:String(children),currency:'USD',hl:'en',gl:'us',api_key:key};
   for(const [k,v] of Object.entries(args))url.searchParams.set(k,v);
   const ctl=new AbortController(),timer=setTimeout(()=>ctl.abort(),20000);
   try{
    const response=await fetch(url.toString(),{signal:ctl.signal,cache:'no-store'});
    if(!response.ok)throw Error('Google Flights provider unavailable');
    const raw=await response.json() as {search_metadata?:{status?:string};error?:string};
    if(raw.error||raw.search_metadata?.status!=='Success')throw Error('Google Flights provider could not complete the search');
    return normalizeGoogleFlights(raw);
   }finally{clearTimeout(timer)}
  });
  return NextResponse.json({configured:true,source:'SerpApi / Google Flights',...data,quotedFor:{adults,children,trip,departureDate:date,...(trip==='roundtrip'?{returnDate}:{})},
   notice:data.offers.length?'Search results for this date and traveler group. Prices may change; baggage and checkout terms vary.':'No matching Google Flights offers found for this date. Try a different date or external search.'},
   {headers:{'Cache-Control':'private, max-age=0'}});
 }catch{
  return NextResponse.json({configured:true,source:'SerpApi / Google Flights',offers:[],notice:'Google Flights search is temporarily unavailable or its free quota has been reached. Use external search.'},{headers:{'Cache-Control':'no-store'}});
 }
}
