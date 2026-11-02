/** Fare exploration UI. All fares must come from /api/flights; no estimate or fabricated data. */
'use client';
import {useEffect,useMemo,useRef,useState} from 'react';
import {ArrowUpRight,CalendarDays,Info,Plane,RefreshCw} from 'lucide-react';
import type {GeocodeResult} from '@/lib/types';
import {AIRPORTS,nearbyAirports} from '@/lib/airports';
import {addDays,shortDate} from '@/lib/planning';

type Fare={date:string;price:number;currency:'USD';source:string;observed:string;airline?:string;transfers?:number;providerLink?:string};
type Reply={configured:boolean;fares:Fare[];notice:string;source:string};
const usd=(n:number)=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',maximumFractionDigits:0}).format(n);
function FlightSearchLink({from,to,date,adults}:{from:string;to:string;date:string;adults:number}){
 const query='Flights from '+from+' to '+to+' on '+date+' for '+adults+' adult'+(adults===1?'':'s');
 // The search URL is a documented Google Search query, not an unsupported Google Flights deep-link format.
 // The traveler opens flight results for the route/date and confirms details with the provider.
 const href='https://www.google.com/search?q='+encodeURIComponent(query);
 return <a href={href} target="_blank" rel="noopener noreferrer" className="outline-btn">Search flights for this date <ArrowUpRight size={15}/></a>;
}
export default function FlightPlanner({origin,destination,arrival,adults,children,onBudget,initialBudget}:{origin?:GeocodeResult|null;destination:GeocodeResult;arrival:string;adults:number;children:number;onBudget:(amount:number|null)=>void;initialBudget?:number|null}){
 const availableFrom=useMemo(()=>nearbyAirports(origin,7),[origin?.lat,origin?.lon]);
 const availableTo=useMemo(()=>nearbyAirports(destination,7),[destination.lat,destination.lon]);
 const [from,setFrom]=useState(availableFrom[0]?.iata||''),[to,setTo]=useState(availableTo[0]?.iata||''),[flightDate,setFlightDate]=useState(arrival||addDays(new Date().toISOString().slice(0,10),14));
 const [chosenDate,setChosenDate]=useState(arrival||addDays(new Date().toISOString().slice(0,10),14));
 const lastRoute=useRef((origin?.lat??'')+','+(origin?.lon??'')+'-'+destination.lat+','+destination.lon),firstLookup=useRef(true);
 const [returnDate,setReturnDate]=useState(''),[trip,setTrip]=useState<'oneway'|'roundtrip'>('oneway'),[passengers,setPassengers]=useState(adults+children);
 const [fares,setFares]=useState<Fare[]>([]),[notice,setNotice]=useState(''),[fetching,setFetching]=useState(false);
 const [selected,setSelected]=useState<Fare|null>(null),[confirmed,setConfirmed]=useState<number|null>(initialBudget??null),[manualTotal,setManualTotal]=useState(initialBudget?String(initialBudget):'');
 // Preserve flight form choices while results sections mount/unmount on tab switches.
 const flightCacheKey='mova-flight-ui-'+(origin?.lat??'none')+'-'+(origin?.lon??'none')+'-'+destination.lat+'-'+destination.lon+'-'+(adults+children);
 const [preferencesReady,setPreferencesReady]=useState(false);
 useEffect(()=>{
  try{const raw=sessionStorage.getItem(flightCacheKey);if(raw){const settings=JSON.parse(raw) as {from?:string;to?:string;flightDate?:string;chosenDate?:string;returnDate?:string;trip?:'oneway'|'roundtrip';passengers?:number;manualTotal?:string};
   if(settings.from)setFrom(settings.from);if(settings.to)setTo(settings.to);
   if(settings.flightDate)setFlightDate(settings.flightDate);if(settings.chosenDate)setChosenDate(settings.chosenDate);
   if(settings.returnDate)setReturnDate(settings.returnDate);if(settings.trip==='oneway'||settings.trip==='roundtrip')setTrip(settings.trip);
   if(typeof settings.passengers==='number'&&settings.passengers>0)setPassengers(settings.passengers);
   if(typeof settings.manualTotal==='string')setManualTotal(settings.manualTotal);
  }}catch{/* Storage may be disabled; defaults still work. */}
  setPreferencesReady(true);
 },[flightCacheKey]);
 useEffect(()=>{if(!preferencesReady)return;try{sessionStorage.setItem(flightCacheKey,JSON.stringify({from,to,flightDate,chosenDate,returnDate,trip,passengers,manualTotal}))}catch{}},[preferencesReady,flightCacheKey,from,to,flightDate,chosenDate,returnDate,trip,passengers,manualTotal]);

 useEffect(()=>{const key=(origin?.lat??'')+','+(origin?.lon??'')+'-'+destination.lat+','+destination.lon;const changed=lastRoute.current!==key;lastRoute.current=key;if(!changed)return;setFrom(availableFrom[0]?.iata||'');setTo(availableTo[0]?.iata||'');setFares([]);setSelected(null);setConfirmed(null);onBudget(null)},[origin?.lat,origin?.lon,destination.lat,destination.lon]);
 const lastPartySize=useRef(adults+children);
 useEffect(()=>{const size=adults+children;if(lastPartySize.current!==size){lastPartySize.current=size;setPassengers(size)}},[adults,children]);
 const dates=useMemo(()=>Array.from({length:14},(_,i)=>addDays(flightDate,i)),[flightDate]);
 useEffect(()=>{
  if(!preferencesReady)return;
  let ignore=false;
  setSelected(null);if(firstLookup.current)firstLookup.current=false;else{setConfirmed(null);onBudget(null)}setFares([]);
  if(!from||!to||from===to||flightDate<new Date().toISOString().slice(0,10)){setNotice('Choose different airports and a future date.');return}
  if(trip==='roundtrip'&&(!returnDate||returnDate<=flightDate)){setNotice('Choose a return date after your departure.');return}
  const abort=new AbortController();setFetching(true);setNotice('');
  const params=new URLSearchParams({origin:from,destination:to,date:flightDate,days:'14',trip,...(trip==='roundtrip'?{return:returnDate}:{})});
  fetch('/api/flights?'+params,{cache:'no-store',signal:abort.signal}).then(async r=>{const d=await r.json() as Reply&{error?:string};if(!r.ok)throw Error(d.error||'Fare source unavailable');if(!ignore){setFares(d.fares||[]);setNotice(d.notice||'')}}).catch(e=>{if(!ignore&&!abort.signal.aborted)setNotice(e instanceof Error?e.message:'Fare data unavailable')}).finally(()=>{if(!ignore)setFetching(false)});
  return()=>{ignore=true;abort.abort()};
 },[from,to,flightDate,returnDate,trip,preferencesReady]);
 const fareByDate=useMemo(()=>new Map(fares.map(f=>[f.date,f])),[fares]);
 const budgetEligible=manualTotal.trim()!==''&&Number.isFinite(Number(manualTotal))&&Number(manualTotal)>0;
 const confirm=()=>{if(!budgetEligible)return;const amount=Math.round(Number(manualTotal));setConfirmed(amount);onBudget(amount)};
 return <section id="flights" className="section"><div className="section-title"><div><div className="eyebrow">01 / YOUR JOURNEY</div><h2>Plan your flight to your new city.</h2><p>Choose your airports, scan nearby dates, and compare actual offers before booking.</p></div></div>
  <div className="card flight-panel">
   {!origin?<p className="soft-note">Add your departure city by choosing <strong>Edit plan</strong> above, then select <strong>Where are you moving from?</strong>. Other parts of your move plan still work without flying.</p>:null}
   <div className="flight-route">
    <label>Departure airport <select aria-label="Departure airport" value={from} onChange={e=>setFrom(e.target.value)}><option value="">Choose airport</option>{[...new Map([...availableFrom,...AIRPORTS].map(a=>[a.iata,a])).values()].map(a=><option value={a.iata} key={a.iata}>{a.iata} · {a.city} — {a.name}</option>)}</select></label>
    <Plane size={22} aria-hidden="true"/>
    <label>Arrival airport <select aria-label="Arrival airport" value={to} onChange={e=>setTo(e.target.value)}><option value="">Choose airport</option>{[...new Map([...availableTo,...AIRPORTS].map(a=>[a.iata,a])).values()].map(a=><option value={a.iata} key={a.iata}>{a.iata} · {a.city} — {a.name}</option>)}</select></label>
   </div>
   <div className="flight-settings"><label>Trip type <select value={trip} onChange={e=>setTrip(e.target.value as 'oneway'|'roundtrip')}><option value="oneway">One-way move</option><option value="roundtrip">Round trip</option></select></label><label>Departure date <input type="date" value={flightDate} min={new Date().toISOString().slice(0,10)} onChange={e=>{setFlightDate(e.target.value);setChosenDate(e.target.value)}}/></label>{trip==='roundtrip'&&<label>Return date <input type="date" value={returnDate} min={addDays(flightDate,1)} onChange={e=>setReturnDate(e.target.value)}/></label>}<label>Travelers <input type="number" min={1} max={20} value={passengers} onChange={e=>{setPassengers(Math.min(20,Math.max(1,Number(e.target.value)||1)));setConfirmed(null);onBudget(null)}}/></label></div>
   <div className="flight-calendar-header"><strong><CalendarDays size={17}/> 14-day fare calendar</strong>{fetching&&<span className="flight-loading"><RefreshCw size={14} className="spin"/> Looking up cached fares…</span>}</div>
   <div className="flight-strip" role="group" aria-label="Flight fares for the next fourteen days">{dates.map(day=>{const f=fareByDate.get(day);return <button type="button" key={day} className={chosenDate===day?'chosen':''} aria-pressed={chosenDate===day} aria-label={day+': '+(f?usd(f.price)+' indicative fare':'Price unavailable, choose date for flight search')} onClick={()=>{if(chosenDate!==day){setConfirmed(null);onBudget(null)}setChosenDate(day);setSelected(f||null)}}><span>{new Date(day+'T12:00:00Z').toLocaleDateString('en-US',{weekday:'short',timeZone:'UTC'})}</span><strong>{new Date(day+'T12:00:00Z').toLocaleDateString('en-US',{month:'short',day:'numeric',timeZone:'UTC'})}</strong><small>{f?usd(f.price):'Price unavailable'}</small></button>})}</div>
   <p className="flight-notice" role="status">{notice||'Displayed prices are cached observed fares, not a live booking quote.'}</p>
   {selected&&<div className="flight-selected"><div><strong>{usd(selected.price)} indicative / 1 adult</strong><span>{shortDate(selected.date)} · {selected.airline||'Airline unspecified'} · {selected.transfers??'Unknown'} stops · {selected.source}</span><small>Observed in searches within the past 48h. Baggage, child fares and final availability may differ.</small></div>{selected.providerLink&&<a href={selected.providerLink} target="_blank" rel="noopener noreferrer" className="outline-btn">View supplier link <ArrowUpRight size={14}/></a>}</div>}
   {from&&to&&from!==to&&<div className="flight-actions"><FlightSearchLink from={from} to={to} date={chosenDate} adults={passengers}/><span>External search results may differ from cached fare data.</span></div>}
   <div className="flight-budget"><div><strong>Include flights in moving budget?</strong><p>Enter a confirmed or manually estimated total for every traveler, baggage and fees. We won't multiply one-adult cached fares into a fake family total.</p></div><label>Total flight budget (USD)<input type="number" min={1} max={100000} value={manualTotal} onChange={e=>{setManualTotal(e.target.value);setConfirmed(null);onBudget(null)}} placeholder="Your total estimate"/></label><button className="outline-btn" onClick={confirm} disabled={!budgetEligible}>Confirm budget</button>{confirmed!==null&&<span className="flight-confirm"><Info size={14}/> {usd(confirmed)} added to your one-time move estimate.</span>}</div>
  </div>
 </section>;
}
