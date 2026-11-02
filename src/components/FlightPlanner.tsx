/** One click loads a 4-day fare calendar plus selected-date flight options. */
'use client';
import {useEffect,useMemo,useRef,useState} from 'react';
import {ArrowUpRight,CalendarDays,Plane,RefreshCw} from 'lucide-react';
import type {GeocodeResult} from '@/lib/types';
import {AIRPORTS,nearbyAirports} from '@/lib/airports';
import {addDays,shortDate} from '@/lib/planning';
import FlightOptions from './FlightOptions';
import type {FlightOption} from '@/lib/searchapi-details';

type Fare={date:string;price:number;currency:'USD';source:string;observed:string};
type Reply={configured:boolean;fares:Fare[];notice:string;source:string;priceBasis?:'one_adult'};
type OptionsReply={configured:boolean;offers:FlightOption[];notice:string;priceBasis?:'one_adult'};
type Trip='oneway'|'roundtrip';
const usd=(n:number)=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',maximumFractionDigits:0}).format(n);
function FlightSearchLink({from,to,date,adults,children}:{from:string;to:string;date:string;adults:number;children:number}){
 const query='Flights from '+from+' to '+to+' on '+date+' for '+adults+' adults'+(children?' and '+children+' children':'');
 return <a href={'https://www.google.com/search?q='+encodeURIComponent(query)} target="_blank" rel="noopener noreferrer" className="flight-external-text">Search flights for selected date <ArrowUpRight size={15}/></a>;
}
export default function FlightPlanner({origin,destination,arrival,adults,children}:{origin?:GeocodeResult|null;destination:GeocodeResult;arrival:string;adults:number;children:number}){
 const availableFrom=useMemo(()=>nearbyAirports(origin,7),[origin?.lat,origin?.lon]);
 const availableTo=useMemo(()=>nearbyAirports(destination,7),[destination.lat,destination.lon]);
 const [from,setFrom]=useState(availableFrom[0]?.iata||''),[to,setTo]=useState(availableTo[0]?.iata||'');
 const [flightDate,setFlightDate]=useState(arrival||addDays(new Date().toISOString().slice(0,10),14));
 const [chosenDate,setChosenDate]=useState(arrival||addDays(new Date().toISOString().slice(0,10),14));
 const [returnDate,setReturnDate]=useState(''),[trip,setTrip]=useState<Trip>('oneway');

 const [fares,setFares]=useState<Fare[]>([]),[notice,setNotice]=useState(''),[fetching,setFetching]=useState(false);
 const [searched,setSearched]=useState(false),[offers,setOffers]=useState<FlightOption[]>([]);
 const [optionsNotice,setOptionsNotice]=useState(''),[optionsForDate,setOptionsForDate]=useState(''),[showOptions,setShowOptions]=useState(false);
 const lastRoute=useRef((origin?.lat??'')+','+(origin?.lon??'')+'-'+destination.lat+','+destination.lon);
 const requestId=useRef(0);
 const [preferencesReady,setPreferencesReady]=useState(false);
 const flightCacheKey='mova-flight-ui-'+(origin?.lat??'none')+'-'+(origin?.lon??'none')+'-'+destination.lat+'-'+destination.lon+'-'+(adults+children)+'-'+arrival;
 useEffect(()=>{
  try{const raw=sessionStorage.getItem(flightCacheKey);if(raw){
   const settings=JSON.parse(raw) as {from?:string;to?:string;flightDate?:string;chosenDate?:string;returnDate?:string;trip?:Trip};
   if(settings.from)setFrom(settings.from);if(settings.to)setTo(settings.to);
   if(settings.flightDate)setFlightDate(settings.flightDate);if(settings.chosenDate)setChosenDate(settings.chosenDate);
   if(typeof settings.returnDate==='string')setReturnDate(settings.returnDate);
   if(settings.trip==='oneway'||settings.trip==='roundtrip')setTrip(settings.trip);
  }}catch{/* Optional browser storage may be disabled. */}
  setPreferencesReady(true);
 },[flightCacheKey]);
 useEffect(()=>{if(!preferencesReady)return;try{sessionStorage.setItem(flightCacheKey,JSON.stringify({from,to,flightDate,chosenDate,returnDate,trip}))}catch{}},[preferencesReady,flightCacheKey,from,to,flightDate,chosenDate,returnDate,trip]);
 useEffect(()=>{
  const key=(origin?.lat??'')+','+(origin?.lon??'')+'-'+destination.lat+','+destination.lon;
  if(lastRoute.current===key)return;lastRoute.current=key;
  setFrom(availableFrom[0]?.iata||'');setTo(availableTo[0]?.iata||'');
 },[origin?.lat,origin?.lon,destination.lat,destination.lon]);
 const dates=useMemo(()=>Array.from({length:4},(_,i)=>addDays(flightDate,i)),[flightDate]);
 const validSearch=Boolean(from&&to&&from!==to&&flightDate>=new Date().toISOString().slice(0,10)&&
  (trip==='oneway'||returnDate>flightDate));
 const quoteKey=['mova-searchapi-calendar-v3-4days',from,to,flightDate,trip,returnDate].join(':');
 useEffect(()=>{
  requestId.current++;setFares([]);setSearched(false);setFetching(false);setNotice('');
  setOffers([]);setOptionsNotice('');setOptionsForDate('');setShowOptions(false);
  if(!preferencesReady||!validSearch)return;
  try{
   const raw=sessionStorage.getItem(quoteKey);if(!raw)return;
   const entry=JSON.parse(raw) as {created:number;response:Reply};
   if(Date.now()-entry.created>60*60_000||!entry.response.configured)return;
   setFares(entry.response.fares||[]);setSearched(true);setNotice(entry.response.notice||'');
  }catch{/* Optional storage may be disabled. */}
 },[quoteKey,preferencesReady,validSearch]);
 useEffect(()=>{
  requestId.current++;setOffers([]);setOptionsNotice('');setOptionsForDate('');setShowOptions(false);setFetching(false);
 },[chosenDate]);
 async function lookup(){
  if(!validSearch||fetching)return;
  const id=++requestId.current,selectedDate=chosenDate;
  setFetching(true);setNotice('');setOptionsNotice('');setShowOptions(true);setOptionsForDate(selectedDate);setOffers([]);
  const cal=new URLSearchParams({origin:from,destination:to,date:flightDate,trip,adults:'1',children:'0',...(trip==='roundtrip'?{return:returnDate}:{})});
  const detail=new URLSearchParams({origin:from,destination:to,date:selectedDate,trip,...(trip==='roundtrip'?{return:returnDate}:{})});
  async function retrieve<T extends {configured?:boolean}>(key:string,url:string):Promise<T>{
   try{
    const raw=sessionStorage.getItem(key);
    if(raw){const stored=JSON.parse(raw) as {created:number;response:T};
     if(Date.now()-stored.created<60*60_000)return stored.response;
    }
   }catch{}
   const response=await fetch(url,{cache:'no-store'});
   const body=await response.json() as T&{error?:string};
   if(!response.ok)throw Error(body.error||'Search unavailable');
   if(body.configured)try{sessionStorage.setItem(key,JSON.stringify({created:Date.now(),response:body}))}catch{}
   return body;
  }
  const optionKey=['mova-flight-options-v1',from,to,selectedDate,trip,returnDate].join(':');
  const [calendar,options]=await Promise.allSettled([
   retrieve<Reply>(quoteKey,'/api/flights?'+cal.toString()),
   retrieve<OptionsReply>(optionKey,'/api/flight-options?'+detail.toString())
  ]);
  if(requestId.current!==id)return;
  if(calendar.status==='fulfilled'){
   setFares(calendar.value.fares||[]);setSearched(Boolean(calendar.value.configured));setNotice(calendar.value.fares?.length?'':calendar.value.notice||'');
  }else{setFares([]);setSearched(false);setNotice('Calendar prices unavailable; flight options may still load.')}
  if(options.status==='fulfilled'){setOffers(options.value.offers||[]);setOptionsNotice(options.value.offers?.length?'':options.value.notice||'');}
  else{setOffers([]);setOptionsNotice('Flight options unavailable. Try a new date or external search.')}
  setFetching(false);
 }
 const fareByDate=useMemo(()=>new Map(fares.map(f=>[f.date,f])),[fares]);

 return <section id="flights" className="section"><div className="section-title"><div><div className="eyebrow">01 / YOUR JOURNEY</div><h2>Plan your flight to your new city.</h2><p>Compare actual searched prices across dates before booking.</p></div></div>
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
   </div>
   {chosenDate!==arrival&&<div className="flight-recommendation"><CalendarDays size={17}/><div><strong>Suggested flight: {shortDate(arrival)}</strong><span>Arrive a few days early to settle in.</span></div><button type="button" className="flight-suggested-reset" onClick={()=>{setFlightDate(arrival);setChosenDate(arrival)}}>Use suggested</button></div>}
   <div className="flight-calendar-header"><strong><CalendarDays size={17}/> 4-day calendar <small>· per adult ticket</small></strong>
    <button type="button" className="outline-btn flight-load" onClick={()=>void lookup()} disabled={!validSearch||fetching}>{fetching?<RefreshCw size={15} className="spin"/>:<Plane size={15}/>} {fetching?'Finding flights…':'Show flight options'}</button>
   </div>
   <div className="flight-strip" role="group" aria-label="Flight prices for four dates">
    {dates.map(day=>{const fare=fareByDate.get(day);return <button type="button" key={day} className={chosenDate===day?'chosen':''} aria-pressed={chosenDate===day} aria-label={day+': '+(fare?usd(fare.price)+' per adult ticket':'Price not retrieved')} onClick={()=>setChosenDate(day)}>
     <span>{new Date(day+'T12:00:00Z').toLocaleDateString('en-US',{weekday:'short',timeZone:'UTC'})}</span>
     <strong>{new Date(day+'T12:00:00Z').toLocaleDateString('en-US',{month:'short',day:'numeric',timeZone:'UTC'})}</strong><small>{fare?usd(fare.price):searched?'No price':'—'}</small>
    </button>})}
   </div>
   {(notice||!showOptions)&&<p className="flight-notice" role="status">{notice||(validSearch?'Select a day and tap Show flight options.':'Choose valid airports and dates.')}</p>}
   {showOptions&&optionsForDate===chosenDate&&<FlightOptions from={from} to={to} date={chosenDate} trip={trip} offers={offers} notice={optionsNotice} loading={fetching}/>}
   {from&&to&&from!==to&&!showOptions&&<p className="flight-fallback">Or <FlightSearchLink from={from} to={to} date={chosenDate} adults={adults} children={children}/></p>}
  </div>
 </section>;
}
