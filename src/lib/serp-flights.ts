/** Normalized SerpApi Google Flights quotes. Search results are not tickets or booking confirmations. */
export type GoogleFlightOffer={
 price:number; currency:'USD'; airline:string; flightNumbers:string[]; stops:number;
 durationMinutes:number|null; departTime:string; arriveTime:string; baggageNotes:string[];
};
export type NormalizedGoogleFlights={
 offers:GoogleFlightOffer[]; googleFlightsUrl:string|null; searchedAt:string|null;
};
type Segment={airline?:unknown;flight_number?:unknown;departure_airport?:{time?:unknown;id?:unknown};arrival_airport?:{time?:unknown;id?:unknown}};
type Offer={price?:unknown;total_duration?:unknown;flights?:Segment[];extensions?:unknown};
type SerpResponse={best_flights?:unknown;other_flights?:unknown;search_metadata?:{status?:unknown;google_flights_url?:unknown;processed_at?:unknown;created_at?:unknown};error?:unknown};
export function safeGoogleFlightsLink(value:unknown):string|null{
 if(typeof value!=='string')return null;
 try{const u=new URL(value);return u.protocol==='https:'&&(u.hostname==='www.google.com'||u.hostname==='google.com')&&u.pathname==='/travel/flights'?u.toString():null}catch{return null}
}
export function normalizeGoogleFlights(input:unknown):NormalizedGoogleFlights{
 const data=(input&&typeof input==='object'?input:{}) as SerpResponse;
 const src=[...(Array.isArray(data.best_flights)?data.best_flights:[]),...(Array.isArray(data.other_flights)?data.other_flights:[])] as Offer[];
 const offers:GoogleFlightOffer[]=[];
 for(const raw of src){
  const price=Number(raw?.price),legs=Array.isArray(raw?.flights)?raw.flights:[];
  if(!Number.isFinite(price)||price<=0||price>100000||legs.length===0)continue;
  const first=legs[0],last=legs[legs.length-1];
  const flightNumbers=legs.map(l=>typeof l.flight_number==='string'?l.flight_number:'').filter(Boolean);
  const airlines=[...new Set(legs.map(l=>typeof l.airline==='string'?l.airline:'').filter(Boolean))];
  const baggageNotes=Array.isArray(raw.extensions)?raw.extensions.filter((v):v is string=>typeof v==='string'&&/bag|luggage|carry.on/i.test(v)).slice(0,2):[];
  const duration=Number(raw.total_duration);
  offers.push({price:Math.round(price),currency:'USD',airline:airlines.join(' + ')||'Airline details unavailable',
   flightNumbers,stops:Math.max(0,legs.length-1),durationMinutes:Number.isFinite(duration)&&duration>0?Math.round(duration):null,
   departTime:typeof first.departure_airport?.time==='string'?first.departure_airport.time:'',
   arriveTime:typeof last.arrival_airport?.time==='string'?last.arrival_airport.time:'',baggageNotes});
 }
 offers.sort((a,b)=>a.price-b.price||a.stops-b.stops);
 const ts=data.search_metadata?.processed_at??data.search_metadata?.created_at;
 return {offers:offers.slice(0,6),googleFlightsUrl:safeGoogleFlightsLink(data.search_metadata?.google_flights_url),
  searchedAt:typeof ts==='string'?ts:null};
}
