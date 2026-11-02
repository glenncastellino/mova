'use client';
import {ArrowUpRight,Clock3,Plane} from 'lucide-react';
import type {FlightOption} from '@/lib/searchapi-details';
type Props={from:string;to:string;date:string;trip:'oneway'|'roundtrip';offers:FlightOption[];notice:string;loading:boolean};
const usd=(value:number)=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',maximumFractionDigits:0}).format(value);
const duration=(mins:number|null)=>mins===null?'Duration unavailable':Math.floor(mins/60)+'h '+mins%60+'m';
const clock=(raw:string)=>{const match=raw.match(/(?:^|\s)(\d{1,2}:\d{2})(?:$|\s)/);return match?match[1]:raw||'—'};
export default function FlightOptions({from,to,date,trip,offers,notice,loading}:Props){
 return <div className="flight-options">
  <div className="flight-options-title">
   <div><span className="flight-options-eyebrow">FLIGHT OPTIONS</span><h3>Flights on {date}</h3><p>All prices are <strong>per adult ticket</strong>, not a group total.</p></div>
  </div>
  {loading&&<p className="flight-notice" role="status">Looking up airlines and schedules…</p>}
  {!loading&&notice&&<p className="flight-notice" role="status">{notice}</p>}
  {!loading&&offers.length>0&&<div className="flight-options-list">{offers.slice(0,6).map((o,i)=><div key={o.id} className="flight-option-card">
   <div className="flight-option-brand">
    <div className="flight-option-logo">{o.logo?<img src={o.logo} width={45} height={45} alt={o.airline+' logo'} loading="lazy" referrerPolicy="no-referrer"/>:<Plane size={22}/>}</div>
    <div><strong>{o.airline}</strong><small>{o.flightNumbers.join(' · ')||'Flight details from Google Flights'}</small></div>
    {i===0&&<span className="flight-best-tag">Lowest shown</span>}
   </div>
   <div className="flight-option-itinerary"><div><strong>{clock(o.departure)}</strong><small>Departure</small></div><div className="flight-option-line"><span><Clock3 size={13}/> {duration(o.durationMinutes)}</span><div className="flight-option-track"/><small>{o.stops===0?'Nonstop':o.stops+' stop'+(o.stops===1?'':'s')}{o.layovers.length?' · '+o.layovers.join(', '):''}</small></div><div><strong>{clock(o.arrival)}</strong><small>Arrival</small></div></div>
   <div className="flight-option-price"><strong>{usd(o.price)}</strong><small>Per adult ticket</small></div>
   {o.baggage.length>0&&<small className="flight-option-bags">{o.baggage.join(' · ')}</small>}
  </div>)}</div>}
  {!loading&&offers.length>0&&<p className="flight-options-tip">Prices are search results, not confirmed tickets. {trip==='roundtrip'?'Final round-trip price depends on return-flight selection. ':''}Baggage, taxes and availability may vary at checkout.</p>}
  {!loading&&<a className="flight-options-external" target="_blank" rel="noopener noreferrer" href={'https://www.google.com/search?q='+encodeURIComponent('Google Flights '+from+' to '+to+' '+date)}>Search matching flights on Google <ArrowUpRight size={15}/></a>}
 </div>;
}
