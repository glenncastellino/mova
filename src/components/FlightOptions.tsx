'use client';
import {useEffect,useMemo,useRef,useState} from 'react';
import {ArrowUpRight,Clock3,Plane,ChevronDown,RefreshCw} from 'lucide-react';
import {sortFlightOptions,type FlightSort,type FlightOption} from '@/lib/searchapi-details';
import {FLIGHT_CLASS_LABELS,type FlightClass} from '@/lib/flight-settings';
type Props={from:string;to:string;date:string;trip:'oneway'|'roundtrip';returnDate:string;travelClass:FlightClass;offers:FlightOption[];notice:string;loading:boolean};
type BookingOption={seller:string;price:number|null;fareType:string;fields:{name:string;value:string}[];action:string|null;notes:string[]};
type BookingReply={stage:'return'|'booking';offers?:FlightOption[];options?:BookingOption[];notice?:string;error?:string};
const usd=(value:number)=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',maximumFractionDigits:0}).format(value);
const duration=(mins:number|null)=>mins===null?'Duration unavailable':Math.floor(mins/60)+'h '+mins%60+'m';
const clock=(raw:string)=>{const match=raw.match(/(?:^|\s)(\d{1,2}:\d{2})(?:$|\s)/);return match?match[1]:raw||'—'};
const sorts:{value:FlightSort;label:string}[]=[
 {value:'price',label:'Price: lowest first'},{value:'departure_time',label:'Departure: earliest'},
 {value:'arrival_time',label:'Arrival: earliest'},{value:'duration',label:'Duration: shortest'},
 {value:'stops',label:'Stops: fewest'}
];
export default function FlightOptions({from,to,date,trip,returnDate,travelClass,offers,notice,loading}:Props){
 const [sortBy,setSortBy]=useState<FlightSort>('price');
 const [selected,setSelected]=useState(''),[bookingLoading,setBookingLoading]=useState(false);
 const [bookingError,setBookingError]=useState(''),[bookingOptions,setBookingOptions]=useState<BookingOption[]>([]);
 const [returnChoices,setReturnChoices]=useState<FlightOption[]>([]);
 const generation=useRef(0),cache=useRef(new Map<string,BookingReply>());
 const sorted=useMemo(()=>sortFlightOptions(offers,sortBy),[offers,sortBy]);
 const contextKey=[from,to,date,trip,returnDate,travelClass].join('|');
 useEffect(()=>{
  generation.current++;setSelected('');setBookingOptions([]);setReturnChoices([]);setBookingLoading(false);setBookingError('');
 },[contextKey]);
 const external='https://www.google.com/search?'+new URLSearchParams({q:'Google Flights '+from+' to '+to+' '+date+' '+FLIGHT_CLASS_LABELS[travelClass]}).toString();
 async function pickFlight(flight:FlightOption,kind?:'booking'|'departure',keepParent=false){
  if(!keepParent)setSelected(flight.id);setBookingError('');setBookingOptions([]);setReturnChoices([]);setBookingLoading(true);
  const id=++generation.current;
  const mode=kind||(trip==='roundtrip'?'departure':'booking');
  const token=mode==='departure'?flight.departureToken:flight.bookingToken;
  if(!token){setBookingLoading(false);setBookingError('A flight-specific booking link is not available from the provider for this itinerary. Open Google Flights to compare it manually.');return}
  const k=[contextKey,mode,token].join('|');
  try{
   let data=cache.current.get(k);
   if(!data){
    const response=await fetch('/api/flight-booking',{method:'POST',cache:'no-store',headers:{'Content-Type':'application/json'},
     body:JSON.stringify({origin:from,destination:to,date,trip,returnDate,travelClass,kind:mode,token})});
    const payload=await response.json() as BookingReply;
    if(!response.ok)throw Error(payload.error||'Booking choices unavailable');
    data=payload;cache.current.set(k,data);
   }
   if(generation.current!==id)return;
   if(data.stage==='return'){setReturnChoices(data.offers||[]);if(!data.offers?.length)setBookingError('No matching return flights were returned.');}
   else{setBookingOptions(data.options||[]);if(!data.options?.length)setBookingError('This itinerary has no available booking seller details.');}
  }catch(e){if(generation.current===id)setBookingError(e instanceof Error?e.message:'Booking options unavailable')}
  finally{if(generation.current===id)setBookingLoading(false)}
 }
 return <div className="flight-options">
  <div className="flight-options-title">
   <div><span className="flight-options-eyebrow">FLIGHT OPTIONS · {FLIGHT_CLASS_LABELS[travelClass]}</span><h3>Flights on {date}</h3><p>Prices <strong>per adult ticket</strong>. Select a flight to see its booking options.</p></div>
   <label className="flight-sort-label">Sort by
    <select aria-label="Sort flight options" value={sortBy} onChange={e=>setSortBy(e.target.value as FlightSort)}>
     {sorts.map(s=><option key={s.value} value={s.value}>{s.label}</option>)}
    </select>
   </label>
  </div>
  {loading&&<p className="flight-notice" role="status">Looking up airlines and schedules…</p>}
  {!loading&&notice&&<p className="flight-notice" role="status">{notice}</p>}
  {!loading&&sorted.length>0&&<div className="flight-options-list">{sorted.map((o,i)=><div key={o.id}>
   <button type="button" className={'flight-option-card flight-option-clickable'+(selected===o.id?' flight-option-active':'')} onClick={()=>void pickFlight(o)} aria-expanded={selected===o.id} aria-label={'View booking for '+o.airline+', '+usd(o.price)+', '+o.stops+' stops'}>
    <div className="flight-option-brand">
     <div className="flight-option-logo">{o.logo?<img src={o.logo} width={45} height={45} alt={o.airline+' logo'} loading="lazy" referrerPolicy="no-referrer"/>:<Plane size={22}/>}</div>
     <div><strong>{o.airline}</strong><small>{o.flightNumbers.join(' · ')||'Flight details from Google Flights'}</small></div>
     {i===0&&sortBy==='price'&&<span className="flight-best-tag">Lowest shown</span>}
    </div>
    <div className="flight-option-itinerary"><div><strong>{clock(o.departure)}</strong><small>Departure</small></div><div className="flight-option-line"><span><Clock3 size={13}/> {duration(o.durationMinutes)}</span><div className="flight-option-track"/><small>{o.stops===0?'Nonstop':o.stops+' stop'+(o.stops===1?'':'s')}{o.layovers.length?' · '+o.layovers.join(', '):''}</small></div><div><strong>{clock(o.arrival)}</strong><small>Arrival</small></div></div>
    <div className="flight-option-price"><strong>{usd(o.price)}</strong><small>Per adult ticket <ChevronDown size={13}/></small></div>
    {o.baggage.length>0&&<small className="flight-option-bags">{o.baggage.join(' · ')}</small>}
   </button>
   {selected===o.id&&<div className="flight-booking-panel" role="region" aria-label={'Booking for '+o.airline}>
    {bookingLoading&&<p className="flight-notice"><RefreshCw size={14} className="spin"/> Checking this itinerary's booking choices…</p>}
    {bookingError&&<p className="flight-notice" role="status">{bookingError} <a href={external} target="_blank" rel="noopener noreferrer">Search Google Flights <ArrowUpRight size={13}/></a></p>}
    {!bookingLoading&&returnChoices.length>0&&<>
     <strong>Select your return flight</strong><small>SearchAPI needs the return leg before it can retrieve a round-trip booking offer.</small>
     <div className="flight-return-list">{returnChoices.map(ret=><button key={ret.id} type="button" onClick={()=>void pickFlight(ret,'booking',true)}>
      <span>{ret.airline} · {clock(ret.departure)} → {clock(ret.arrival)} · {ret.stops===0?'Nonstop':ret.stops+' stop(s)'}</span>
      <strong>{usd(ret.price)}</strong>
     </button>)}</div>
    </>}
    {!bookingLoading&&bookingOptions.length>0&&<>
     <strong>Book this selected itinerary</strong><small>These are booking partners returned by SearchAPI for this flight. Final price may differ.</small>
     <div className="flight-booking-choices">{bookingOptions.map((opt,idx)=><div className="flight-booking-choice" key={idx}>
      <div><strong>{opt.seller}</strong><small>{opt.fareType||'Fare details at checkout'}{opt.notes.length?' · '+opt.notes.slice(0,2).join(' · '):''}</small></div>
      {opt.price!==null&&<strong>{usd(opt.price)}</strong>}
      {opt.action&&opt.fields.length>0?<form action={opt.action} method="POST" target="_blank" rel="noopener noreferrer">
       {opt.fields.map((field,k)=><input key={k} type="hidden" name={field.name} value={field.value}/>)}
       <button type="submit">Continue to booking <ArrowUpRight size={13}/></button>
      </form>:<small>Online handoff unavailable</small>}
     </div>)}</div>
    </>}
   </div>}
  </div>)}</div>}
  {!loading&&offers.length>0&&<p className="flight-options-tip">Booking choices use a further SearchAPI search when you open a card. Only provider-supplied flight tokens are used; no guessed Google booking links. {trip==='roundtrip'?'Pick a return flight before continuing. ':''}Verify final ticket price, baggage and rules before payment.</p>}
  {!loading&&<a className="flight-options-external" target="_blank" rel="noopener noreferrer" href={external}>Search route on Google <ArrowUpRight size={15}/></a>}
 </div>;
}
