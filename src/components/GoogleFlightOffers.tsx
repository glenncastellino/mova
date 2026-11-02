'use client';
import {useEffect,useState} from 'react';
import {ArrowUpRight,LoaderCircle,Search} from 'lucide-react';
import {shortDate} from '@/lib/planning';

type Offer={price:number;currency:'USD';airline:string;flightNumbers:string[];stops:number;durationMinutes:number|null;departTime:string;arriveTime:string;baggageNotes:string[]};
type Response={configured:boolean;source:string;offers:Offer[];notice:string;googleFlightsUrl?:string|null;searchedAt?:string|null;error?:string;quotedFor?:{adults:number;children:number;trip:string}};
const usd=(n:number)=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',maximumFractionDigits:0}).format(n);
const time=(n:number|null)=>n===null?'Duration unavailable':Math.floor(n/60)+'h '+String(n%60).padStart(2,'0')+'m';
export default function GoogleFlightOffers({origin,destination,date,trip,returnDate,adults,children}:{origin:string;destination:string;date:string;trip:'oneway'|'roundtrip';returnDate:string;adults:number;children:number}){
 const [response,setResponse]=useState<Response|null>(null),[loading,setLoading]=useState(false);
 const [message,setMessage]=useState('');
 const valid=Boolean(origin&&destination&&origin!==destination&&date&&(trip==='oneway'||returnDate>date));
 const queryKey=[origin,destination,date,trip,returnDate,adults,children].join(':');
 useEffect(()=>{
  setResponse(null);setMessage('');setLoading(false);
  if(!valid)return;
  try{
   const stored=sessionStorage.getItem('mova-serp-quote:'+queryKey);
   if(!stored)return;
   const entry=JSON.parse(stored) as {time:number;data:Response};
   if(Date.now()-entry.time<45*60_000&&entry.data?.configured&&entry.data.offers?.length)setResponse(entry.data);
  }catch{/* Browser storage may be disabled. */}
 },[queryKey,valid]);
 async function check(){
  if(!valid||loading)return;
  setLoading(true);setMessage('');
  const params=new URLSearchParams({origin,destination,date,trip,adults:String(adults),children:String(children),...(trip==='roundtrip'?{return:returnDate}:{})});
  try{
   const res=await fetch('/api/flight-offers?'+params.toString(),{cache:'no-store'});
   const data=await res.json() as Response;
   if(!res.ok)throw Error(data.error||'Flight search unavailable');
   setResponse(data);
   if(data.configured&&data.offers.length)try{sessionStorage.setItem('mova-serp-quote:'+queryKey,JSON.stringify({time:Date.now(),data}))}catch{}
  }catch(e){setMessage(e instanceof Error?e.message:'Unable to fetch flights. Try external search.')}
  finally{setLoading(false)}
 }
 return <div className="serp-flight-box" aria-label="Google Flights offers">
  <div className="serp-flight-head"><div><strong>Google Flights offers</strong><p>{shortDate(date)} · {adults} adult{adults===1?'':'s'}{children?' + '+children+' child'+(children===1?'':'ren'):''} · {trip==='roundtrip'?'Round trip':'One way'}</p></div>
   <button type="button" className="outline-btn" onClick={check} disabled={!valid||loading}>
    {loading?<LoaderCircle size={15} className="spin"/>:<Search size={15}/>}
    {loading?'Checking…':response?.offers?.length?'Refresh prices':'Check prices'}
   </button>
  </div>
  <p className="serp-flight-explain">Checks one date at a time to conserve the free API quota. Prices come from Google Flights search via SerpApi, not from an airline booking system.</p>
  {!valid&&<p className="soft-note">Choose valid airports and dates to check flight prices.</p>}
  {message&&<p role="status" className="flight-notice">{message}</p>}
  {response?.notice&&<p role="status" className="flight-notice">{response.notice}</p>}
  {response?.offers?.length?<>
   <div className="serp-offer-list">{response.offers.slice(0,3).map((o,i)=><div className="serp-offer" key={i}><div className="serp-offer-main"><strong>{o.airline}</strong><span>{o.flightNumbers.join(' · ')||'Flight details'}</span><small>{time(o.durationMinutes)} · {o.stops===0?'Nonstop':o.stops+' stop'+(o.stops===1?'':'s')}</small>{o.baggageNotes.length>0&&<small>{o.baggageNotes.join(' · ')}</small>}</div><div className="serp-offer-price"><strong>{usd(o.price)}</strong><small>USD · searched group</small></div></div>)}</div>
   {response.googleFlightsUrl&&<a className="outline-btn serp-link" href={response.googleFlightsUrl} target="_blank" rel="noopener noreferrer">Open matching Google Flights search <ArrowUpRight size={15}/></a>}
   <p className="serp-flight-disclaimer">Price represents this search's traveler group, not a confirmed booking. For round trips, return-flight selection may change the final total. Verify availability, baggage and fees on Google Flights.</p>
  </>:null}
  {response?.searchedAt&&<small className="serp-searched">Provider result processed: {response.searchedAt}</small>}
 </div>;
}
