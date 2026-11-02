'use client';
import {useEffect,useRef,useState} from 'react';
import {ArrowUpRight,Clock3,Plane,RefreshCw} from 'lucide-react';
type Offer={id:string;price:number;airline:string;logo:string|null;flightNumbers:string[];departure:string;arrival:string;durationMinutes:number|null;stops:number;layovers:string[];baggage:string[]};
type Reply={configured:boolean;priceBasis:'one_adult';source:string;offers:Offer[];notice:string};
type Props={from:string;to:string;date:string;trip:'oneway'|'roundtrip';returnDate:string};
const usd=(value:number)=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',maximumFractionDigits:0}).format(value);
const duration=(mins:number|null)=>mins===null?'Duration unavailable':Math.floor(mins/60)+'h '+mins%60+'m';
const clock=(raw:string)=>{const match=raw.match(/(?:^|\s)(\d{1,2}:\d{2})(?:$|\s)/);return match?match[1]:raw||'—'};
export default function FlightOptions({from,to,date,trip,returnDate}:Props){
 const [offers,setOffers]=useState<Offer[]>([]),[notice,setNotice]=useState(''),[loading,setLoading]=useState(false),[searched,setSearched]=useState(false);
 const generation=useRef(0);
 const queryKey=[from,to,date,trip,returnDate].join(':');
 const valid=Boolean(from&&to&&date&&from!==to&&(trip==='oneway'||returnDate>date));
 useEffect(()=>{
  generation.current++;setOffers([]);setNotice('');setLoading(false);setSearched(false);
  if(!valid)return;
  try{const raw=sessionStorage.getItem('mova-flight-options-v1:'+queryKey);if(!raw)return;
   const cache=JSON.parse(raw) as {created:number;result:Reply};
   if(Date.now()-cache.created<60*60_000&&cache.result.configured){setOffers(cache.result.offers);setNotice(cache.result.notice);setSearched(true)}
  }catch{}
 },[queryKey,valid]);
 async function search(){
  if(!valid||loading)return;
  const id=++generation.current;setLoading(true);setNotice('');setOffers([]);setSearched(false);
  const params=new URLSearchParams({origin:from,destination:to,date,trip,...(trip==='roundtrip'?{return:returnDate}:{})});
  try{
   const response=await fetch('/api/flight-options?'+params.toString(),{cache:'no-store'});
   const body=await response.json() as Reply&{error?:string};
   if(!response.ok)throw Error(body.error||'Flight search unavailable');
   if(generation.current!==id)return;
   setOffers(body.offers||[]);setNotice(body.notice);setSearched(Boolean(body.configured));
   if(body.configured)try{sessionStorage.setItem('mova-flight-options-v1:'+queryKey,JSON.stringify({created:Date.now(),result:body}))}catch{}
  }catch(e){if(generation.current===id)setNotice(e instanceof Error?e.message:'Flight search unavailable')}
  finally{if(generation.current===id)setLoading(false)}
 }
 return <div className="flight-options">
  <div className="flight-options-title">
   <div><span className="flight-options-eyebrow">EXPLORE FLIGHTS</span><h3>Choose your flight</h3><p>Options for {date} · prices are <strong>per adult ticket</strong></p></div>
   <button type="button" className="outline-btn flight-load" onClick={()=>void search()} disabled={!valid||loading}>{loading?<RefreshCw size={15} className="spin"/>:<Plane size={15}/>} {loading?'Loading flights…':searched?'Refresh options':'Show flight options'}</button>
  </div>
  <p className="flight-options-tip">One additional SearchAPI request loads real airlines, times and stops for the selected day. No automatic searches as you swipe dates.</p>
  {notice&&<p className="flight-notice" role="status">{notice}</p>}
  {offers.length>0&&<div className="flight-options-list">{offers.slice(0,6).map((o,i)=><div key={o.id} className="flight-option-card">
   <div className="flight-option-brand">
    <div className="flight-option-logo">{o.logo?<img src={o.logo} width={45} height={45} alt={o.airline+' logo'} loading="lazy" referrerPolicy="no-referrer"/>:<Plane size={22}/>}</div>
    <div><strong>{o.airline}</strong><small>{o.flightNumbers.join(' · ')||'Flight details from Google Flights'}</small></div>
    {i===0&&<span className="flight-best-tag">Lowest shown</span>}
   </div>
   <div className="flight-option-itinerary"><div><strong>{clock(o.departure)}</strong><small>Departure</small></div><div className="flight-option-line"><span><Clock3 size={13}/> {duration(o.durationMinutes)}</span><div className="flight-option-track"/><small>{o.stops===0?'Nonstop':o.stops+' stop'+(o.stops===1?'':'s')}{o.layovers.length?' · '+o.layovers.join(', '):''}</small></div><div><strong>{clock(o.arrival)}</strong><small>Arrival</small></div></div>
   <div className="flight-option-price"><strong>{usd(o.price)}</strong><small>Per adult ticket</small></div>
   {o.baggage.length>0&&<small className="flight-option-bags">{o.baggage.join(' · ')}</small>}
  </div>)}</div>}
  {searched&&offers.length>0&&<p className="flight-options-tip">Search results, not confirmed tickets. {trip==='roundtrip'?'Return flight selection may change the round-trip total. ':''}Child fares, taxes, baggage and final availability must be confirmed with the airline.</p>}
  {offers.length>0&&<a className="flight-options-external" target="_blank" rel="noopener noreferrer" href={'https://www.google.com/search?q='+encodeURIComponent('Google Flights '+from+' to '+to+' '+date)}>Search matching flights on Google <ArrowUpRight size={15}/></a>}
 </div>;
}
