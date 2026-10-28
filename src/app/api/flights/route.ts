import {NextRequest,NextResponse} from 'next/server';
import {validIata} from '@/lib/airports';
import {fail,cached} from '@/lib/net';
export const runtime='nodejs';
type RawFare={origin?:string;destination?:string;departure_at?:string;price?:number;airline?:string;transfers?:number;link?:string;expires_at?:string};
type Result={date:string;price:number;currency:'USD';source:'Travelpayouts/Aviasales';observed:'Recent user searches (up to 48 hours old)';airline?:string;transfers?:number;providerLink?:string};
const iso=(s:string)=>/^\d{4}-\d{2}-\d{2}$/.test(s)&&!Number.isNaN(Date.parse(s+'T12:00:00Z'));
const validReturn=(s:string,departure:string)=>iso(s)&&s>departure;
function normalize(data:RawFare[],origin:string,destination:string,date:string,days:number){
 const last=new Date(date+'T12:00:00Z');last.setUTCDate(last.getUTCDate()+days-1);
 const until=last.toISOString().slice(0,10);
 const found=new Map<string,Result>();
 for(const f of data){
  const day=String(f.departure_at||'').slice(0,10),price=Number(f.price);
  if(!iso(day)||day<date||day>until||!Number.isFinite(price)||price<=0)continue;
  if(f.origin&&f.origin!==origin||f.destination&&f.destination!==destination)continue;
  const safeLink=typeof f.link==='string'&&f.link.startsWith('/search/')?'https://www.aviasales.com'+f.link:undefined;
  const result:Result={date:day,price,currency:'USD',source:'Travelpayouts/Aviasales',observed:'Recent user searches (up to 48 hours old)',airline:f.airline,transfers:f.transfers,providerLink:safeLink};
  if(!found.has(day)||price<found.get(day)!.price)found.set(day,result);
 }
 return [...found.values()].sort((a,b)=>a.date.localeCompare(b.date));
}
export async function GET(req:NextRequest){
 const p=req.nextUrl.searchParams,origin=(p.get('origin')||'').toUpperCase(),destination=(p.get('destination')||'').toUpperCase();
 const date=p.get('date')||'',days=Math.min(14,Math.max(1,Number(p.get('days')||14))),returnDate=p.get('return')||'',trip=p.get('trip')==='roundtrip'?'roundtrip':'oneway';
 if(!validIata(origin)||!validIata(destination)||origin===destination||!iso(date)||date<new Date().toISOString().slice(0,10))return fail('Choose different valid origin/destination airports and a future travel date.');
 if(!Number.isInteger(days)||days<1||days>14)return fail('Invalid calendar duration.');
 if(trip==='roundtrip'&&!validReturn(returnDate,date))return fail('Choose a return date after departure.');
 const token=process.env.TRAVELPAYOUTS_API_KEY;
 if(!token)return NextResponse.json({configured:false,source:'Travelpayouts/Aviasales',fares:[],notice:'Flight price provider is not configured. Compare live prices using an external flight search.'},{headers:{'Cache-Control':'no-store'}});
 const monthSet=new Set<string>(),start=new Date(date+'T12:00:00Z');
 for(let i=0;i<days;i++){const d=new Date(start);d.setUTCDate(start.getUTCDate()+i);monthSet.add(d.toISOString().slice(0,7))}
 try{
  const responses=await Promise.all([...monthSet].slice(0,2).map(async(month)=>{
   const url=new URL('https://api.travelpayouts.com/aviasales/v3/prices_for_dates');
   for(const [k,v] of Object.entries({origin,destination,departure_at:month,one_way:trip==='oneway'?'true':'false',market:'us',currency:'usd',sorting:'price',limit:'100',page:'1',token}))url.searchParams.set(k,v);
   const result=await cached('flight:v1:'+origin+':'+destination+':'+month+':'+trip,15*60_000,async()=>{
    const ctl=new AbortController(),timer=setTimeout(()=>ctl.abort(),8000);
    try{
     const resp=await fetch(url.toString(),{cache:'no-store',signal:ctl.signal});
     if(!resp.ok)throw Error('Airfare supplier HTTP '+resp.status);
     return await resp.json() as {success?:boolean;data?:RawFare[];currency?:string};
    }finally{clearTimeout(timer)}
   });
   if(result.success===false||!Array.isArray(result.data)||result.currency&&result.currency.toLowerCase()!=='usd')return [];
   return result.data;
  }));
  const fares=normalize(responses.flat(),origin,destination,date,days);
  return NextResponse.json({configured:true,source:'Travelpayouts/Aviasales',fares,notice:'Indicative cached fares from searches in the past 48 hours; actual prices, seats, baggage and taxes may differ. One-adult fare, not a household quote.'},{headers:{'Cache-Control':'no-store'}});
 }catch{return NextResponse.json({configured:true,source:'Travelpayouts/Aviasales',fares:[],notice:'Fare data is temporarily unavailable. Search the current price at the booking site.'},{headers:{'Cache-Control':'no-store'}})}
}
