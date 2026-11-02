/** Fare exploration UI. All fares must come from /api/flights; no estimate or fabricated data. */
'use client';
import {useEffect,useMemo,useRef,useState} from 'react';
import {ArrowUpRight,CalendarDays,Plane,RefreshCw} from 'lucide-react';
import type {GeocodeResult} from '@/lib/types';
import {AIRPORTS,nearbyAirports} from '@/lib/airports';
import {addDays,shortDate} from '@/lib/planning';
import GoogleFlightOffers from './GoogleFlightOffers';

type Fare={date:string;price:number;currency:'USD';source:string;observed:string;airline?:string;transfers?:number;providerLink?:string};
type Reply={configured:boolean;fares:Fare[];notice:string;source:string};
const usd=(n:number)=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',maximumFractionDigits:0}).format(n);
function FlightSearchLink({from,to,date,adults,children}:{from:string;to:string;date:string;adults:number;children:number}){
 const query='Flights from '+from+' to '+to+' on '+date+' for '+adults+' adult'+(adults===1?'':'s')+(children?', '+children+' child'+(children===1?'':'ren'):'');
 // The search URL is a documented Google Search query, not an unsupported Google Flights deep-link format.
 // The traveler opens flight results for the route/date and confirms details with the provider.
 const href='https://www.google.com/search?q='+encodeURIComponent(query);
 return <a href={href} target="_blank" rel="noopener noreferrer" className="outline-btn">Search flights for this date <ArrowUpRight size={15}/></a>;
}
export default function FlightPlanner({origin,destination,arrival,adults,children}:{origin?:GeocodeResult|null;destination:GeocodeResult;arrival:string;adults:number;children:number}){
 const availableFrom=useMemo(()=>nearbyAirports(origin,7),[origin?.lat,origin?.lon]);
 const availableTo=useMemo(()=>nearbyAirports(destination,7),[destination.lat,destination.lon]);
 const [from,setFrom]=useState(availableFrom[0]?.iata||''),[to,setTo]=useState(availableTo[0]?.iata||''),[flightDate,setFlightDate]=useState(arrival||addDays(new Date().toISOString().slice(0,10),14));
 const [chosenDate,setChosenDate]=useState(arrival||addDays(new Date().toISOString().slice(0,10),14));
 const lastRoute=useRef((origin?.lat??'')+','+(origin?.lon??'')+'-'+destination.lat+','+destination.lon);
 const [returnDate,setReturnDate]=useState(''),[trip,setTrip]=useState<'oneway'|'roundtrip'>('oneway');
 const [adultCount,setAdultCount]=useState(Math.min(9,Math.max(1,adults))),[childCount,setChildCount]=useState(Math.min(8,Math.max(0,children)));
 const [fares,setFares]=useState<Fare[]>([]),[notice,setNotice]=useState(''),[fetching,setFetching]=useState(false);
 const [selected,setSelected]=useState<Fare|null>(null);
 const [fareProviderConfigured,setFareProviderConfigured]=useState<boolean|null>(null);
 // Preserve flight form choices while results sections mount/unmount on tab switches.
 const flightCacheKey='mova-flight-ui-'+(origin?.lat??'none')+'-'+(origin?.lon??'none')+'-'+destination.lat+'-'+destination.lon+'-'+(adults+children);
 const [preferencesReady,setPreferencesReady]=useState(false);
 useEffect(()=>{
  try{const raw=sessionStorage.getItem(flightCacheKey);if(raw){const settings=JSON.parse(raw) as {from?:string;to?:string;flightDate?:string;chosenDate?:string;returnDate?:string;trip?:'oneway'|'roundtrip';adultCount?:number;childCount?:number};
   if(settings.from)setFrom(settings.from);if(settings.to)setTo(settings.to);
   if(settings.flightDate)setFlightDate(settings.flightDate);if(settings.chosenDate)setChosenDate(settings.chosenDate);
   if(settings.returnDate)setReturnDate(settings.returnDate);if(settings.trip==='oneway'||settings.trip==='roundtrip')setTrip(settings.trip);
   if(typeof settings.adultCount==='number'&&settings.adultCount>=1&&settings.adultCount<=9)setAdultCount(settings.adultCount);
   if(typeof settings.childCount==='number'&&settings.childCount>=0&&settings.childCount<=8)setChildCount(settings.childCount);
  }}catch{/* Storage may be disabled; defaults still work. */}
  setPreferencesReady(true);
 },[flightCacheKey]);
 useEffect(()=>{if(!preferencesReady)return;try{sessionStorage.setItem(flightCacheKey,JSON.stringify({from,to,flightDate,chosenDate,returnDate,trip,adultCount,childCount}))}catch{}},[preferencesReady,flightCacheKey,from,to,flightDate,chosenDate,returnDate,trip,adultCount,childCount]);

 useEffect(()=>{const key=(origin?.lat??'')+','+(origin?.lon??'')+'-'+destination.lat+','+destination.lon;const changed=lastRoute.current!==key;lastRoute.current=key;if(!changed)return;setFrom(availableFrom[0]?.iata||'');setTo(availableTo[0]?.iata||'');setFares([]);setSelected(null);setFareProviderConfigured(null)},[origin?.lat,origin?.lon,destination.lat,destination.lon]);
 const lastParty=useRef(adults+':'+children);
 useEffect(()=>{const party=adults+':'+children;if(lastParty.current!==party){lastParty.current=party;setAdultCount(Math.min(9,Math.max(1,adults)));setChildCount(Math.min(8,Math.max(0,children)))}},[adults,children]);
 const dates=useMemo(()=>Array.from({length:14},(_,i)=>addDays(flightDate,i)),[flightDate]);
 useEffect(()=>{
  if(!preferencesReady)return;
  let ignore=false;
  setSelected(null);setFares([]);setFareProviderConfigured(null);
  if(!from||!to||from===to||flightDate<new Date().toISOString().slice(0,10)){setNotice('Choose different airports and a future date.');return}
  if(trip==='roundtrip'&&(!returnDate||returnDate<=flightDate)){setNotice('Choose a return date after your departure.');return}
  const abort=new AbortController();setFetching(true);setNotice('');
  const params=new URLSearchParams({origin:from,destination:to,date:flightDate,days:'14',trip,...(trip==='roundtrip'?{return:returnDate}:{})});
  fetch('/api/flights?'+params,{cache:'no-store',signal:abort.signal}).then(async r=>{const d=await r.json() as Reply&{error?:string};if(!r.ok)throw Error(d.error||'Fare source unavailable');if(!ignore){setFareProviderConfigured(Boolean(d.configured));setFares(d.fares||[]);setNotice(d.notice||'')}}).catch(e=>{if(!ignore&&!abort.signal.aborted)setNotice(e instanceof Error?e.message:'Fare data unavailable')}).finally(()=>{if(!ignore)setFetching(false)});
  return()=>{ignore=true;abort.abort()};
 },[from,to,flightDate,returnDate,trip,preferencesReady]);
 const fareByDate=useMemo(()=>new Map(fares.map(f=>[f.date,f])),[fares]);
 return <section id="flights" className="section"><div className="section-title"><div><div className="eyebrow">01 / YOUR JOURNEY</div><h2>Plan your flight to your new city.</h2><p>Choose your airports, scan nearby dates, and compare actual offers before booking.</p></div></div>
  <div className="card flight-panel">
   {!origin?<p className="soft-note">Add your departure city by choosing <strong>Edit plan</strong> above, then select <strong>Where are you moving from?</strong>. Other parts of your move plan still work without flying.</p>:null}
   <div className="flight-route">
    <label>Departure airport <select aria-label="Departure airport" value={from} onChange={e=>setFrom(e.target.value)}><option value="">Choose airport</option>{[...new Map([...availableFrom,...AIRPORTS].map(a=>[a.iata,a])).values()].map(a=><option value={a.iata} key={a.iata}>{a.iata} · {a.city} — {a.name}</option>)}</select></label>
    <Plane size={22} aria-hidden="true"/>
    <label>Arrival airport <select aria-label="Arrival airport" value={to} onChange={e=>setTo(e.target.value)}><option value="">Choose airport</option>{[...new Map([...availableTo,...AIRPORTS].map(a=>[a.iata,a])).values()].map(a=><option value={a.iata} key={a.iata}>{a.iata} · {a.city} — {a.name}</option>)}</select></label>
   </div>
   <div className="flight-settings"><label>Trip type <select value={trip} onChange={e=>setTrip(e.target.value as 'oneway'|'roundtrip')}><option value="oneway">One-way move</option><option value="roundtrip">Round trip</option></select></label><label>Departure date <input type="date" value={flightDate} min={new Date().toISOString().slice(0,10)} onChange={e=>{setFlightDate(e.target.value);setChosenDate(e.target.value)}}/></label>{trip==='roundtrip'&&<label>Return date <input type="date" value={returnDate} min={addDays(flightDate,1)} onChange={e=>setReturnDate(e.target.value)}/></label>}<label>Adults <input type="number" min={1} max={Math.max(1,9-childCount)} value={adultCount} onChange={e=>setAdultCount(Math.min(Math.max(1,9-childCount),Math.max(1,Number(e.target.value)||1)))}/></label><label>Children <input type="number" min={0} max={Math.min(8,9-adultCount)} value={childCount} onChange={e=>setChildCount(Math.min(Math.min(8,9-adultCount),Math.max(0,Number(e.target.value)||0)))}/></label></div>
   <div className="flight-calendar-header"><strong><CalendarDays size={17}/> 14-day fare calendar</strong>{fetching&&<span className="flight-loading"><RefreshCw size={14} className="spin"/> Looking up cached fares…</span>}</div>
   <div className="flight-strip" role="group" aria-label="Flight fares for the next fourteen days">{dates.map(day=>{const f=fareByDate.get(day);return <button type="button" key={day} className={chosenDate===day?'chosen':''} aria-pressed={chosenDate===day} aria-label={day+': '+(f?usd(f.price)+' indicative fare':'Price unavailable, choose date for flight search')} onClick={()=>{setChosenDate(day);setSelected(f||null)}}><span>{new Date(day+'T12:00:00Z').toLocaleDateString('en-US',{weekday:'short',timeZone:'UTC'})}</span><strong>{new Date(day+'T12:00:00Z').toLocaleDateString('en-US',{month:'short',day:'numeric',timeZone:'UTC'})}</strong><small>{f?usd(f.price):fareProviderConfigured===false?'Check fares':'Price unavailable'}</small></button>})}</div>
   <p className="flight-notice" role="status">{fareProviderConfigured===false?'Cached calendar fares are unavailable. Select a date and check Google Flights prices below.':notice||'Calendar prices are indicative cached fares, generally for one adult.'}</p>
   {selected&&<div className="flight-selected"><div><strong>{usd(selected.price)} indicative / 1 adult</strong><span>{shortDate(selected.date)} · {selected.airline||'Airline unspecified'} · {selected.transfers??'Unknown'} stops · {selected.source}</span><small>Observed in searches within the past 48h. Baggage, child fares and final availability may differ.</small></div>{selected.providerLink&&<a href={selected.providerLink} target="_blank" rel="noopener noreferrer" className="outline-btn">View supplier link <ArrowUpRight size={14}/></a>}</div>}
   {from&&to&&from!==to&&<GoogleFlightOffers origin={from} destination={to} date={chosenDate} trip={trip} returnDate={returnDate} adults={adultCount} children={childCount}/>}
   {from&&to&&from!==to&&<div className="flight-actions"><FlightSearchLink from={from} to={to} date={chosenDate} adults={adultCount} children={childCount}/><span>External search results may differ from cached fare data.</span></div>}

  </div>
 </section>;
}
