/** One click loads a 4-day fare calendar plus selected-date flight options. */
'use client';
import {useEffect,useMemo,useRef,useState} from 'react';
import {ArrowUpRight,CalendarDays,Plane,RefreshCw} from 'lucide-react';
import type {GeocodeResult} from '@/lib/types';
import {AIRPORTS,nearbyAirports} from '@/lib/airports';
import {addDays,shortDate} from '@/lib/planning';
import FlightOptions from './FlightOptions';
import type {FlightOption} from '@/lib/searchapi-details';
import {FLIGHT_CLASSES,FLIGHT_CLASS_LABELS,type FlightClass} from '@/lib/flight-settings';

type Fare={date:string;price:number;currency:'USD';source:string;observed:string};
type Reply={configured:boolean;fares:Fare[];notice:string;source:string;priceBasis?:'one_adult'};
type OptionsReply={configured:boolean;offers:FlightOption[];notice:string;priceBasis?:'one_adult';retryable?:boolean};
type DateOptions={offers:FlightOption[];notice:string;status:'loading'|'loaded'|'error'};
type Trip='oneway'|'roundtrip';
const usd=(n:number)=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',maximumFractionDigits:0}).format(n);
function FlightSearchLink({from,to,date,adults,children}:{from:string;to:string;date:string;adults:number;children:number}){
 const query='Flights from '+from+' to '+to+' on '+date+' for '+adults+' adults'+(children?' and '+children+' children':'');
 return <a href={'https://www.google.com/search?q='+encodeURIComponent(query)} target="_blank" rel="noopener noreferrer" className="flight-external-text">Search this route on Google <ArrowUpRight size={15}/></a>;
}
export default function FlightPlanner({origin,destination,arrival,adults,children}:{origin?:GeocodeResult|null;destination:GeocodeResult;arrival:string;adults:number;children:number}){
 const availableFrom=useMemo(()=>nearbyAirports(origin,7),[origin?.lat,origin?.lon]);
 const availableTo=useMemo(()=>nearbyAirports(destination,7),[destination.lat,destination.lon]);
 const [from,setFrom]=useState(availableFrom[0]?.iata||''),[to,setTo]=useState(availableTo[0]?.iata||'');
 const [flightDate,setFlightDate]=useState(arrival||addDays(new Date().toISOString().slice(0,10),14));
 const [chosenDate,setChosenDate]=useState(arrival||addDays(new Date().toISOString().slice(0,10),14));
 const [returnDate,setReturnDate]=useState(''),[trip,setTrip]=useState<Trip>('oneway');
 const [travelClass,setTravelClass]=useState<FlightClass>('economy');

 const [fares,setFares]=useState<Fare[]>([]),[notice,setNotice]=useState(''),[fetching,setFetching]=useState(false);
 const [searched,setSearched]=useState(false),[searchActivated,setSearchActivated]=useState(false);
 const [optionsByKey,setOptionsByKey]=useState<Record<string,DateOptions>>({});
 const inFlightOptions=useRef(new Set<string>());
 const lastRoute=useRef((origin?.lat??'')+','+(origin?.lon??'')+'-'+destination.lat+','+destination.lon);
 const requestId=useRef(0);
 const [preferencesReady,setPreferencesReady]=useState(false);
 const flightCacheKey='mova-flight-ui-'+(origin?.lat??'none')+'-'+(origin?.lon??'none')+'-'+destination.lat+'-'+destination.lon+'-'+(adults+children)+'-'+arrival;
 useEffect(()=>{
  // Apply the actual suggested arrival date before restoring any explicit selection.
  // Otherwise a changed plan can retain a stale date from the previous plan.
  setPreferencesReady(false);setFlightDate(arrival);setChosenDate(arrival);
  try{const raw=sessionStorage.getItem(flightCacheKey);if(raw){
   const settings=JSON.parse(raw) as {from?:string;to?:string;flightDate?:string;chosenDate?:string;returnDate?:string;trip?:Trip;travelClass?:FlightClass};
   if(settings.from)setFrom(settings.from);if(settings.to)setTo(settings.to);
   if(settings.flightDate)setFlightDate(settings.flightDate);if(settings.chosenDate)setChosenDate(settings.chosenDate);
   if(typeof settings.returnDate==='string')setReturnDate(settings.returnDate);
   if(settings.trip==='oneway'||settings.trip==='roundtrip')setTrip(settings.trip);
   if(settings.travelClass&&FLIGHT_CLASSES.some(c=>c===settings.travelClass))setTravelClass(settings.travelClass);
  }}catch{/* Optional browser storage may be disabled. */}
  setPreferencesReady(true);
 },[flightCacheKey]);
 useEffect(()=>{if(!preferencesReady)return;try{sessionStorage.setItem(flightCacheKey,JSON.stringify({from,to,flightDate,chosenDate,returnDate,trip,travelClass}))}catch{}},[preferencesReady,flightCacheKey,from,to,flightDate,chosenDate,returnDate,trip,travelClass]);
 useEffect(()=>{
  const key=(origin?.lat??'')+','+(origin?.lon??'')+'-'+destination.lat+','+destination.lon;
  if(lastRoute.current===key)return;lastRoute.current=key;
  setFrom(availableFrom[0]?.iata||'');setTo(availableTo[0]?.iata||'');
 },[origin?.lat,origin?.lon,destination.lat,destination.lon]);
 const dates=useMemo(()=>Array.from({length:4},(_,i)=>addDays(flightDate,i)),[flightDate]);
 const validSearch=Boolean(from&&to&&from!==to&&flightDate>=new Date().toISOString().slice(0,10)&&
  (trip==='oneway'||returnDate>flightDate));
 const quoteKey=['mova-searchapi-calendar-v4-cabin',from,to,flightDate,trip,returnDate,travelClass].join(':');
 const optionsKey=['mova-flight-options-v2-cabin',from,to,chosenDate,trip,returnDate,travelClass].join(':');
 const selectedOptions=optionsByKey[optionsKey];
 useEffect(()=>{
  // Changing a route or calendar window resets the active search, but switching
  // a date tile never erases previously loaded itinerary results.
  requestId.current++;setFares([]);setSearched(false);setFetching(false);setNotice('');setSearchActivated(false);
  if(!preferencesReady||!validSearch)return;
  try{
   const raw=sessionStorage.getItem(quoteKey);if(!raw)return;
   const entry=JSON.parse(raw) as {created:number;response:Reply};
   if(Date.now()-entry.created>60*60_000||!entry.response.configured)return;
   setFares(entry.response.fares||[]);setSearched(true);
   setNotice(entry.response.fares?.length?'':entry.response.notice||'');
   setSearchActivated(true);
  }catch{/* Optional browser storage. */}
 },[quoteKey,preferencesReady,validSearch]);
 useEffect(()=>{
  if(!searchActivated||!validSearch||selectedOptions||inFlightOptions.current.has(optionsKey))return;
  const key=optionsKey;
  inFlightOptions.current.add(key);
  setOptionsByKey(prev=>({...prev,[key]:{offers:[],notice:'',status:'loading'}}));
  void (async()=>{
   try{
    let result:OptionsReply|null=null;
    try{
     const raw=sessionStorage.getItem(key);
     if(raw){const saved=JSON.parse(raw) as {created:number;response:OptionsReply};
      if(Date.now()-saved.created<60*60_000&&saved.response.configured&&!saved.response.retryable)
       result=saved.response;
     }
    }catch{/* Optional browser storage. */}
    if(!result){
     const params=new URLSearchParams({origin:from,destination:to,date:chosenDate,trip,class:travelClass,
      ...(trip==='roundtrip'?{return:returnDate}:{})});
     const response=await fetch('/api/flight-options?'+params.toString(),{cache:'no-store'});
     const body=await response.json() as OptionsReply&{error?:string};
     if(!response.ok)throw Error(body.error||'Flight choices unavailable');
     result=body;
     if(result.configured&&!result.retryable)try{
      sessionStorage.setItem(key,JSON.stringify({created:Date.now(),response:result}));
     }catch{}
    }
    const state:DateOptions={offers:result.offers||[],notice:result.offers?.length?'':result.notice||'No flight options returned.',
     status:result.retryable||!result.configured?'error':'loaded'};
    setOptionsByKey(prev=>({...prev,[key]:state}));
   }catch{
    setOptionsByKey(prev=>({...prev,[key]:{offers:[],notice:'Flight options unavailable for this day. Try Show flight options again or search externally.',status:'error'}}));
   }finally{inFlightOptions.current.delete(key)}
  })();
 },[searchActivated,validSearch,optionsKey,selectedOptions,from,to,chosenDate,trip,returnDate,travelClass]);
 async function lookup(){
  if(!validSearch||fetching)return;
  setSearchActivated(true);
  if(selectedOptions?.status==='error'&&!inFlightOptions.current.has(optionsKey)){
   setOptionsByKey(prev=>{const next={...prev};delete next[optionsKey];return next});
  }
  const id=++requestId.current;setFetching(true);setNotice('');
  const params=new URLSearchParams({origin:from,destination:to,date:flightDate,trip,class:travelClass,adults:'1',
   children:'0',...(trip==='roundtrip'?{return:returnDate}:{})});
  try{
   let data:Reply|null=null;
   try{const raw=sessionStorage.getItem(quoteKey);
    if(raw){const saved=JSON.parse(raw) as {created:number;response:Reply};
     if(Date.now()-saved.created<60*60_000&&saved.response.configured)data=saved.response;
    }
   }catch{}
   if(!data){
    const response=await fetch('/api/flights?'+params.toString(),{cache:'no-store'});
    const body=await response.json() as Reply&{error?:string};
    if(!response.ok)throw Error(body.error||'Calendar unavailable');
    data=body;
    if(data.configured&&data.fares?.length)try{
     sessionStorage.setItem(quoteKey,JSON.stringify({created:Date.now(),response:data}));
    }catch{}
   }
   if(requestId.current!==id)return;
   setFares(data.fares||[]);setSearched(Boolean(data.configured));
   setNotice(data.fares?.length?'':data.notice||'');
  }catch{if(requestId.current===id)setNotice('Calendar prices unavailable. Airline choices may still load.')}
  finally{if(requestId.current===id)setFetching(false)}
 }
 const fareByDate=useMemo(()=>new Map(fares.map(f=>[f.date,f])),[fares]);

 return <section id="flights" className="section"><div className="section-title"><div><div className="eyebrow">01 / YOUR JOURNEY</div><h2>Find your flight to your new city.</h2><p>Compare available flight options across dates, then verify prices and baggage before booking.</p></div></div>
  <div className="card flight-panel">
   {!origin&&<p className="soft-note">To select nearby departure airports, add your origin city using <strong>Edit plan</strong>. You can still plan a move without flights.</p>}
   <div className="flight-route">
    <label>Departure airport <select aria-label="Departure airport" value={from} onChange={e=>setFrom(e.target.value)}><option value="">Choose airport</option>{[...new Map([...availableFrom,...AIRPORTS].map(a=>[a.iata,a])).values()].map(a=><option value={a.iata} key={a.iata}>{a.iata} · {a.city} — {a.name}</option>)}</select></label>
    <Plane size={22} aria-hidden="true"/>
    <label>Arrival airport <select aria-label="Arrival airport" value={to} onChange={e=>setTo(e.target.value)}><option value="">Choose airport</option>{[...new Map([...availableTo,...AIRPORTS].map(a=>[a.iata,a])).values()].map(a=><option value={a.iata} key={a.iata}>{a.iata} · {a.city} — {a.name}</option>)}</select></label>
   </div>
   <div className="flight-settings">
    <label>Trip type <select value={trip} onChange={e=>setTrip(e.target.value as Trip)}><option value="oneway">One-way move</option><option value="roundtrip">Round trip</option></select></label>
    <label>Departure date <input type="date" value={flightDate} min={new Date().toISOString().slice(0,10)} onChange={e=>{setFlightDate(e.target.value);setChosenDate(e.target.value)}}/></label>
    {trip==='roundtrip'&&<label>Return date <input type="date" value={returnDate} min={addDays(flightDate,1)} onChange={e=>setReturnDate(e.target.value)}/></label>}
    <label>Cabin class <select aria-label="Cabin class" value={travelClass} onChange={e=>setTravelClass(e.target.value as FlightClass)}>{FLIGHT_CLASSES.map(c=><option key={c} value={c}>{FLIGHT_CLASS_LABELS[c]}</option>)}</select></label>
   </div>
   {preferencesReady&&flightDate!==arrival&&chosenDate!==arrival&&<div className="flight-recommendation"><CalendarDays size={17}/><div><strong>Suggested flight: {shortDate(arrival)}</strong><span>Arrive a few days early to settle in.</span></div><button type="button" className="flight-suggested-reset" onClick={()=>{setFlightDate(arrival);setChosenDate(arrival)}}>Use suggested</button></div>}
   <div className="flight-calendar-header"><strong><CalendarDays size={17}/> 4-day calendar <small>· per adult ticket</small></strong>
    <button type="button" className="outline-btn flight-load" onClick={()=>void lookup()} disabled={!validSearch||fetching}>{fetching?<RefreshCw size={15} className="spin"/>:<Plane size={15}/>} {fetching?'Finding flights…':'Show flight options'}</button>
   </div>
   <div className="flight-strip" role="group" aria-label="Flight prices for four dates">
    {dates.map(day=>{const fare=fareByDate.get(day);return <button type="button" key={day} className={chosenDate===day?'chosen':''} aria-pressed={chosenDate===day} aria-label={day+': '+(fare?usd(fare.price)+' per adult ticket':'Price not retrieved')} onClick={()=>setChosenDate(day)}>
     <span>{new Date(day+'T12:00:00Z').toLocaleDateString('en-US',{weekday:'short',timeZone:'UTC'})}</span>
     <strong>{new Date(day+'T12:00:00Z').toLocaleDateString('en-US',{month:'short',day:'numeric',timeZone:'UTC'})}</strong><small>{fare?usd(fare.price):searched?'No price':'—'}</small>
    </button>})}
   </div>
   {(notice||!searchActivated)&&<p className="flight-notice" role="status">{notice||(validSearch?'Select a day and tap Show flight options.':'Choose valid airports and dates.')}</p>}
   {searchActivated&&<FlightOptions from={from} to={to} date={chosenDate} trip={trip} returnDate={returnDate} travelClass={travelClass} offers={selectedOptions?.offers||[]} notice={selectedOptions?.notice||''} loading={!selectedOptions||selectedOptions.status==='loading'}/>}
   {from&&to&&from!==to&&!searchActivated&&<p className="flight-fallback">Or <FlightSearchLink from={from} to={to} date={chosenDate} adults={adults} children={children}/></p>}
  </div>
 </section>;
}
