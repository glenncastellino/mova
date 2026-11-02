/** Normalize SearchAPI Google Flights individual itineraries, with trusted airline logo URLs. */
export type FlightOption={
 id:string;price:number;airline:string;logo:string|null;flightNumbers:string[];departure:string;arrival:string;
 durationMinutes:number|null;stops:number;layovers:string[];baggage:string[];
 bookingToken?:string;departureToken?:string;
};
type Leg={airline?:unknown;airline_logo?:unknown;flight_number?:unknown;departure_airport?:{time?:unknown;date?:unknown};arrival_airport?:{time?:unknown;date?:unknown}};
type Raw={flights?:unknown;price?:unknown;airline_logo?:unknown;total_duration?:unknown;layovers?:unknown;extensions?:unknown;booking_token?:unknown;departure_token?:unknown};
export function safeAirlineLogo(v:unknown):string|null{
 if(typeof v!=='string')return null;
 try{
  const u=new URL(v);
  if(u.protocol==='https:'&&u.hostname==='www.gstatic.com'&&/^\/flights\/airline_logos\/70px\/[A-Za-z0-9_-]{2,18}\.png$/.test(u.pathname))return u.toString();
 }catch{}
 return null;
}
export function normalizeFlightOptions(data:unknown):FlightOption[]{
 const source=(data&&typeof data==='object'?data:{}) as {best_flights?:unknown;other_flights?:unknown};
 const raw=[...(Array.isArray(source.best_flights)?source.best_flights:[]),...(Array.isArray(source.other_flights)?source.other_flights:[])] as Raw[];
 const results:FlightOption[]=[];
 for(const v of raw){
  const legs=Array.isArray(v.flights)?v.flights as Leg[]:[];
  const price=v.price;
  if(typeof price!=='number'||!Number.isFinite(price)||price<=0||price>50000||legs.length===0)continue;
  const airlineList=[...new Set(legs.map(l=>typeof l.airline==='string'?l.airline.trim():'').filter(Boolean))];
  const flightNumbers=legs.map(l=>typeof l.flight_number==='string'?l.flight_number:'').filter(Boolean);
  const first=legs[0],last=legs[legs.length-1];
  const duration=typeof v.total_duration==='number'&&v.total_duration>0?v.total_duration:null;
  const baggage=Array.isArray(v.extensions)?v.extensions.filter((x):x is string=>typeof x==='string'&&/bag|luggage|carry.on/i.test(x)).slice(0,2):[];
  const layovers=Array.isArray(v.layovers)?v.layovers.map((x:{name?:unknown})=>typeof x?.name==='string'?x.name:'').filter(Boolean):[];
  results.push({id:flightNumbers.join('-')+'-'+String(price)+'-'+results.length,price,airline:airlineList.join(' + ')||'Airline not specified',
   logo:safeAirlineLogo(v.airline_logo)||safeAirlineLogo(first.airline_logo),flightNumbers,
   departure:typeof first.departure_airport?.time==='string'?first.departure_airport.time:'',
   arrival:typeof last.arrival_airport?.time==='string'?last.arrival_airport.time:'',
   durationMinutes:duration,stops:legs.length-1,layovers,baggage,
   ...(typeof v.booking_token==='string'&&v.booking_token.length<8000?{bookingToken:v.booking_token}:{}),
   ...(typeof v.departure_token==='string'&&v.departure_token.length<8000?{departureToken:v.departure_token}:{})});
 }
 return results.sort((a,b)=>a.price-b.price||a.stops-b.stops).slice(0,16);
}

/** Compare local flight times as wall-clock values. Missing times sort last. */
function clockMinutes(value:string):number{
 const dt=value.match(/^(\d{4}-\d{2}-\d{2})\s+(\d{1,2}):(\d{2})/);
 if(dt){
  const n=Date.parse(dt[1]+'T'+dt[2].padStart(2,'0')+':'+dt[3]+':00Z');
  if(Number.isFinite(n))return n/60000;
 }
 const match=value.match(/(?:^|\s)(\d{1,2}):(\d{2})(?:$|\s)/);
 if(!match)return Number.POSITIVE_INFINITY;
 return Number(match[1])*60+Number(match[2]);
}
export type FlightSort='price'|'departure_time'|'arrival_time'|'duration'|'stops';
export function sortFlightOptions(offers:FlightOption[],sort:FlightSort):FlightOption[]{
 const copy=[...offers];
 const finite=(n:number|null)=>n===null?Number.POSITIVE_INFINITY:n;
 return copy.sort((a,b)=>{
  let delta=0;
  if(sort==='price')delta=a.price-b.price;
  else if(sort==='departure_time')delta=clockMinutes(a.departure)-clockMinutes(b.departure);
  else if(sort==='arrival_time')delta=clockMinutes(a.arrival)-clockMinutes(b.arrival);
  else if(sort==='duration')delta=finite(a.durationMinutes)-finite(b.durationMinutes);
  else delta=a.stops-b.stops;
  // Stable deterministic tie-break; does not modify original cached provider order.
  return delta||a.price-b.price||a.id.localeCompare(b.id);
 });
}
