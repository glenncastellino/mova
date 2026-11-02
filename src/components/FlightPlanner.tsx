/** Flight calendar: provider prices only, with a single explicit search per 14-day range. */
'use client';
import {useEffect,useMemo,useRef,useState} from 'react';
import {ArrowUpRight,CalendarDays,Plane,RefreshCw} from 'lucide-react';
import type {GeocodeResult} from '@/lib/types';
import {AIRPORTS,nearbyAirports} from '@/lib/airports';
import {addDays,shortDate} from '@/lib/planning';

type Fare={date:string;price:number;currency:'USD';source:string;observed:string};
type Reply={configured:boolean;fares:Fare[];notice:string;source:string;googleFlightsUrl?:string;group?:{adults:number;children:number}};
type Trip='oneway'|'roundtrip';
const usd=(n:number)=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',maximumFractionDigits:0}).format(n);
function FlightSearchLink({from,to,date,adults,children}:{from:string;to:string;date:string;adults:number;children:number}){
 const query='Flights from '+from+' to '+to+' on '+date+' for '+adults+' adults'+(children?' and '+children+' children':'');
 return <a href={'https://www.google.com/search?q='+encodeURIComponent(query)} target="_blank" rel="noopener noreferrer" className="outline-btn">Search flights for selected date <ArrowUpRight size={15}/></a>;
}
export default function FlightPlanner({origin,destination,arrival,adults,children}:{origin?:GeocodeResult|null;destination:GeocodeResult;arrival:string;adults:number;children:number}){
 const availableFrom=useMemo(()=>nearbyAirports(origin,7),[origin?.lat,origin?.lon]);
 const availableTo=useMemo(()=>nearbyAirports(destination,7),[destination.lat,destination.lon]);
 const [from,setFrom]=useState(availableFrom[0]?.iata||''),[to,setTo]=useState(availableTo[0]?.iata||'');
 const [flightDate,setFlightDate]=useState(arrival||addDays(new Date().toISOString().slice(0,10),14));
 const [chosenDate,setChosenDate]=useState(arrival||addDays(new Date().toISOString().slice(0,10),14));
 const [returnDate,setReturnDate]=useState(''),[trip,setTrip]=useState<Trip>('oneway');
 const [adultCount,setAdultCount]=useState(Math.min(9,Math.max(1,adults))),[childCount,setChildCount]=useState(Math.min(8,Math.max(0,children)));
 const [fares,setFares]=useState<Fare[]>([]),[notice,setNotice]=useState(''),[fetching,setFetching]=useState(false);
 const [searched,setSearched]=useState(false),[providerLink,setProviderLink]=useState<string|undefined>(undefined);
 const lastRoute=useRef((origin?.lat??'')+','+(origin?.lon??'')+'-'+destination.lat+','+destination.lon);
 const lastParty=useRef(adults+':'+children),requestId=useRef(0);
 const [preferencesReady,setPreferencesReady]=useState(false);
 const flightCacheKey='mova-flight-ui-'+(origin?.lat??'none')+'-'+(origin?.lon??'none')+'-'+destination.lat+'-'+destination.lon+'-'+(adults+children);
 useEffect(()=>{
  try{const raw=sessionStorage.getItem(flightCacheKey);if(raw){
   const settings=JSON.parse(raw) as {from?:string;to?:string;flightDate?:string;chosenDate?:string;returnDate?:string;trip?:Trip;adultCount?:number;childCount?:number};
   if(settings.from)setFrom(settings.from);if(settings.to)setTo(settings.to);
   if(settings.flightDate)setFlightDate(settings.flightDate);if(settings.chosenDate)setChosenDate(settings.chosenDate);
   if(typeof settings.returnDate==='string')setReturnDate(settings.returnDate);
   if(settings.trip==='oneway'||settings.trip==='roundtrip')setTrip(settings.trip);
   if(typeof settings.adultCount==='number'&&settings.adultCount>=1&&settings.adultCount<=9)setAdultCount(settings.adultCount);
   if(typeof settings.childCount==='number'&&settings.childCount>=0&&settings.childCount<=8)setChildCount(settings.childCount);
  }}catch{/* Optional browser storage may be disabled. */}
  setPreferencesReady(true);
 },[flightCacheKey]);
 useEffect(()=>{if(!preferencesReady)return;try{sessionStorage.setItem(flightCacheKey,JSON.stringify({from,to,flightDate,chosenDate,returnDate,trip,adultCount,childCount}))}catch{}},[preferencesReady,flightCacheKey,from,to,flightDate,chosenDate,returnDate,trip,adultCount,childCount]);
 useEffect(()=>{
  const key=(origin?.lat??'')+','+(origin?.lon??'')+'-'+destination.lat+','+destination.lon;
  if(lastRoute.current===key)return;lastRoute.current=key;
  setFrom(availableFrom[0]?.iata||'');setTo(availableTo[0]?.iata||'');
 },[origin?.lat,origin?.lon,destination.lat,destination.lon]);
 useEffect(()=>{
  const party=adults+':'+children;if(lastParty.current===party)return;lastParty.current=party;
  setAdultCount(Math.min(9,Math.max(1,adults)));setChildCount(Math.min(8,Math.max(0,children)));
 },[adults,children]);
 const dates=useMemo(()=>Array.from({length:14},(_,i)=>addDays(flightDate,i)),[flightDate]);
 const validSearch=Boolean(from&&to&&from!==to&&flightDate>=new Date().toISOString().slice(0,10)&&
  (trip==='oneway'||returnDate>flightDate)&&adultCount>=1&&adultCount+childCount<=9);
 const quoteKey=['mova-searchapi-calendar-v1',from,to,flightDate,trip,returnDate,adultCount,childCount].join(':');
 useEffect(()=>{
  requestId.current++;setFares([]);setSearched(false);setProviderLink(undefined);setFetching(false);setNotice('');
  if(!preferencesReady||!validSearch)return;
  try{const raw=sessionStorage.getItem(quoteKey);if(!raw)return;
   const entry=JSON.parse(raw) as {created:number;response:Reply};
   if(Date.now()-entry.created>60*60_000||!entry.response.configured)return;
   setFares(entry.response.fares||[]);setSearched(true);
   setNotice(entry.response.notice||'');setProviderLink(entry.response.googleFlightsUrl);
  }catch{/* Optional browser storage may be disabled. */}
 },[quoteKey,preferencesReady,validSearch]);
 async function lookup(){
  if(!validSearch||fetching)return;
  const id=++requestId.current;
  setFetching(true);setFares([]);setSearched(false);setProviderLink(undefined);setNotice('');
  const params=new URLSearchParams({origin:from,destination:to,date:flightDate,trip,adults:String(adultCount),
   children:String(childCount),...(trip==='roundtrip'?{return:returnDate}:{})});
  try{
   const response=await fetch('/api/flights?'+params,{cache:'no-store'});
   const body=await response.json() as Reply&{error?:string};
   if(!response.ok)throw Error(body.error||'Calendar search unavailable');
   if(requestId.current!==id)return;
   setFares(body.fares||[]);setSearched(Boolean(body.configured));
   setNotice(body.notice||'');setProviderLink(body.googleFlightsUrl);
   if(body.configured)try{sessionStorage.setItem(quoteKey,JSON.stringify({created:Date.now(),response:body}))}catch{}
  }catch(e){if(requestId.current===id)setNotice(e instanceof Error?e.message:'Calendar search unavailable')}
  finally{if(requestId.current===id)setFetching(false)}
 }
 const fareByDate=useMemo(()=>new Map(fares.map(f=>[f.date,f])),[fares]);
 const chosen=fareByDate.get(chosenDate);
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
    <label>Adults <input type="number" min={1} max={Math.max(1,9-childCount)} value={adultCount} onChange={e=>setAdultCount(Math.min(Math.max(1,9-childCount),Math.max(1,Number(e.target.value)||1)))}/></label>
    <label>Children <input type="number" min={0} max={Math.min(8,9-adultCount)} value={childCount} onChange={e=>setChildCount(Math.min(Math.min(8,9-adultCount),Math.max(0,Number(e.target.value)||0)))}/></label>
   </div>
   <div className="flight-calendar-header"><strong><CalendarDays size={17}/> 14-day Google Flights calendar</strong>
    <button type="button" className="outline-btn flight-load" onClick={()=>void lookup()} disabled={!validSearch||fetching}>{fetching?<RefreshCw size={15} className="spin"/>:<CalendarDays size={15}/>} {fetching?'Checking…':searched?'Refresh prices':'Find 14-day prices'}</button>
   </div>
   <div className="flight-strip" role="group" aria-label="Flight prices for fourteen dates">
    {dates.map(day=>{const fare=fareByDate.get(day);return <button type="button" key={day} className={chosenDate===day?'chosen':''} aria-pressed={chosenDate===day} aria-label={day+': '+(fare?usd(fare.price)+' Google Flights search price':'Price not retrieved')} onClick={()=>setChosenDate(day)}>
     <span>{new Date(day+'T12:00:00Z').toLocaleDateString('en-US',{weekday:'short',timeZone:'UTC'})}</span>
     <strong>{new Date(day+'T12:00:00Z').toLocaleDateString('en-US',{month:'short',day:'numeric',timeZone:'UTC'})}</strong><small>{fare?usd(fare.price):searched?'No price':'—'}</small>
    </button>})}
   </div>
   <p className="flight-notice" role="status">{notice||(validSearch?'Click Find 14-day prices for one API search. Changing dates does not consume another search until you click.':'Choose different airports and valid departure/return dates.')}</p>
   {chosen&&<div className="flight-selected"><div><strong>{usd(chosen.price)} · Google Flights search price</strong><span>{shortDate(chosenDate)} · {adultCount} adult{adultCount!==1?'s':''}{childCount?' + '+childCount+' child'+(childCount===1?'':'ren'):''} · {chosen.source}</span><small>Search results for your selected traveler group, not a ticket or guaranteed checkout total. Verify baggage and final price.</small></div>{providerLink&&<a href={providerLink} target="_blank" rel="noopener noreferrer" className="outline-btn">View Google Flights search <ArrowUpRight size={14}/></a>}</div>}
   {from&&to&&from!==to&&<div className="flight-actions"><FlightSearchLink from={from} to={to} date={chosenDate} adults={adultCount} children={childCount}/><span>Compare final itineraries and prices on the booking site.</span></div>}
  </div>
 </section>;
}
