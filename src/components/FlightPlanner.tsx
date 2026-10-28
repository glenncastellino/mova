/** Fare exploration UI. All fares must come from /api/flights; no estimate or fabricated data. */
'use client';
import {useEffect,useMemo,useState} from 'react';
import {ArrowUpRight,CalendarDays,Info,Plane,RefreshCw} from 'lucide-react';
import type {GeocodeResult} from '@/lib/types';
import {AIRPORTS,nearbyAirports} from '@/lib/airports';
import {addDays,shortDate} from '@/lib/planning';

type Fare={date:string;price:number;currency:'USD';source:string;observed:string;airline?:string;transfers?:number;providerLink?:string};
type Reply={configured:boolean;fares:Fare[];notice:string;source:string};
const label=(iata:string)=>AIRPORTS.find(a=>a.iata===iata);
const usd=(n:number)=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',maximumFractionDigits:0}).format(n);
function FlightSearchLink({from,to,date,adults}:{from:string;to:string;date:string;adults:number}){
 const query='Flights from '+from+' to '+to+' on '+date+' for '+adults+' adult'+(adults===1?'':'s');
 // Natural-language Google Flights search is a discovery link, NOT a preserved booking quote.
 const href='https://www.google.com/travel/flights?q='+encodeURIComponent(query);
 return <a href={href} target="_blank" rel="noopener noreferrer" className="outline-btn">Compare live flights <ArrowUpRight size={15}/></a>;
}
export default function FlightPlanner({origin,destination,arrival,adults,children,onBudget}:{origin?:GeocodeResult|null;destination:GeocodeResult;arrival:string;adults:number;children:number;onBudget:(amount:number|null)=>void}){
 const availableFrom=useMemo(()=>nearbyAirports(origin,7),[origin?.lat,origin?.lon]);
 const availableTo=useMemo(()=>nearbyAirports(destination,7),[destination.lat,destination.lon]);
 const [from,setFrom]=useState(''),[to,setTo]=useState(''),[flightDate,setFlightDate]=useState(arrival||addDays(new Date().toISOString().slice(0,10),14));
 const [returnDate,setReturnDate]=useState(''),[trip,setTrip]=useState<'oneway'|'roundtrip'>('oneway'),[passengers,setPassengers]=useState(adults+children);
 const [fares,setFares]=useState<Fare[]>([]),[notice,setNotice]=useState(''),[fetching,setFetching]=useState(false);
 const [selected,setSelected]=useState<Fare|null>(null),[confirmed,setConfirmed]=useState<number|null>(null),[manualTotal,setManualTotal]=useState('');
 useEffect(()=>{setFrom(availableFrom[0]?.iata||'');setTo(availableTo[0]?.iata||'');setFares([]);setSelected(null);setConfirmed(null);onBudget(null)},[origin?.lat,origin?.lon,destination.lat,destination.lon]);
 useEffect(()=>{setPassengers(adults+children)},[adults,children]);
 const dates=useMemo(()=>Array.from({length:14},(_,i)=>addDays(flightDate,i)),[flightDate]);
 useEffect(()=>{
  let ignore=false;
  setSelected(null);setConfirmed(null);onBudget(null);setFares([]);
  if(!from||!to||from===to||flightDate<new Date().toISOString().slice(0,10)){setNotice('Choose different airports and a future date.');return}
  if(trip==='roundtrip'&&(!returnDate||returnDate<=flightDate)){setNotice('Choose a return date after your departure.');return}
  const abort=new AbortController();setFetching(true);setNotice('');
  const params=new URLSearchParams({origin:from,destination:to,date:flightDate,days:'14',trip,...(trip==='roundtrip'?{return:returnDate}:{})});
  fetch('/api/flights?'+params,{cache:'no-store',signal:abort.signal}).then(async r=>{const d=await r.json() as Reply&{error?:string};if(!r.ok)throw Error(d.error||'Fare source unavailable');if(!ignore){setFares(d.fares||[]);setNotice(d.notice||'')}}).catch(e=>{if(!ignore&&!abort.signal.aborted)setNotice(e instanceof Error?e.message:'Fare data unavailable')}).finally(()=>{if(!ignore)setFetching(false)});
  return()=>{ignore=true;abort.abort()};
 },[from,to,flightDate,returnDate,trip]);
 const fareByDate=useMemo(()=>new Map(fares.map(f=>[f.date,f])),[fares]);
 const budgetEligible=manualTotal.trim()!==''&&Number.isFinite(Number(manualTotal))&&Number(manualTotal)>0;
 const confirm=()=>{if(!budgetEligible)return;const amount=Math.round(Number(manualTotal));setConfirmed(amount);onBudget(amount)};
 return <section id="flights" className="section"><div className="section-title"><div><div className="eyebrow">06 / GETTING THERE</div><h2>Plan your flight to your new city.</h2><p>Choose your airports, scan nearby dates, and compare actual offers before booking.</p></div></div>
  <div className="card flight-panel">
   {!origin?<p className="soft-note">Add your departure city by choosing <strong>Edit plan</strong> above, then select <strong>Where are you moving from?</strong>. Other parts of your move plan still work without flying.</p>:null}
   <div className="flight-route">
    <label>Departure airport <select aria-label="Departure airport" value={from} onChange={e=>setFrom(e.target.value)}><option value="">Choose airport</option>{[...new Map([...availableFrom,...AIRPORTS].map(a=>[a.iata,a])).values()].map(a=><option value={a.iata} key={a.iata}>{a.iata} · {a.city} — {a.name}</option>)}</select></label>
    <Plane size={22} aria-hidden="true"/>
    <label>Arrival airport <select aria-label="Arrival airport" value={to} onChange={e=>setTo(e.target.value)}><option value="">Choose airport</option>{[...new Map([...availableTo,...AIRPORTS].map(a=>[a.iata,a])).values()].map(a=><option value={a.iata} key={a.iata}>{a.iata} · {a.city} — {a.name}</option>)}</select></label>
   </div>
   <div className="flight-settings"><label>Trip type <select value={trip} onChange={e=>setTrip(e.target.value as 'oneway'|'roundtrip')}><option value="oneway">One-way move</option><option value="roundtrip">Round trip</option></select></label><label>Departure date <input type="date" value={flightDate} min={new Date().toISOString().slice(0,10)} onChange={e=>setFlightDate(e.target.value)}/></label>{trip==='roundtrip'&&<label>Return date <input type="date" value={returnDate} min={addDays(flightDate,1)} onChange={e=>setReturnDate(e.target.value)}/></label>}<label>Travelers <input type="number" min={1} max={20} value={passengers} onChange={e=>setPassengers(Math.min(20,Math.max(1,Number(e.target.value)||1)))}/></label></div>
   <div className="flight-calendar-header"><strong><CalendarDays size={17}/> 14-day fare calendar</strong>{fetching&&<span className="flight-loading"><RefreshCw size={14} className="spin"/> Looking up cached fares…</span>}</div>
   <div className="flight-strip" role="group" aria-label="Flight fares for the next fourteen days">{dates.map(day=>{const f=fareByDate.get(day);return <button type="button" key={day} className={selected?.date===day?'chosen':''} aria-pressed={selected?.date===day} onClick={()=>setSelected(f||null)} disabled={!f}><span>{new Date(day+'T12:00:00Z').toLocaleDateString('en-US',{weekday:'short',timeZone:'UTC'})}</span><strong>{new Date(day+'T12:00:00Z').toLocaleDateString('en-US',{month:'short',day:'numeric',timeZone:'UTC'})}</strong><small>{f?usd(f.price):'Price unavailable'}</small></button>})}</div>
   <p className="flight-notice" role="status">{notice||'Displayed prices are cached observed fares, not a live booking quote.'}</p>
   {selected&&<div className="flight-selected"><div><strong>{usd(selected.price)} indicative / 1 adult</strong><span>{shortDate(selected.date)} · {selected.airline||'Airline unspecified'} · {selected.transfers??'Unknown'} stops · {selected.source}</span><small>Observed in searches within the past 48h. Baggage, child fares and final availability may differ.</small></div>{selected.providerLink&&<a href={selected.providerLink} target="_blank" rel="noopener noreferrer" className="outline-btn">View supplier link <ArrowUpRight size={14}/></a>}</div>}
   {from&&to&&from!==to&&<div className="flight-actions"><FlightSearchLink from={from} to={to} date={selected?.date||flightDate} adults={passengers}/><span>External search results may differ from cached fare data.</span></div>}
   <div className="flight-budget"><div><strong>Include flights in moving budget?</strong><p>Enter a confirmed or manually estimated total for every traveler, baggage and fees. We won't multiply one-adult cached fares into a fake family total.</p></div><label>Total flight budget (USD)<input type="number" min={1} max={100000} value={manualTotal} onChange={e=>{setManualTotal(e.target.value);setConfirmed(null);onBudget(null)}} placeholder="Your total estimate"/></label><button className="outline-btn" onClick={confirm} disabled={!budgetEligible}>Confirm budget</button>{confirmed!==null&&<span className="flight-confirm"><Info size={14}/> {usd(confirmed)} added to your one-time move estimate.</span>}</div>
  </div>
 </section>;
}
