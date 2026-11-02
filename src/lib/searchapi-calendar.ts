/** Normalizes a SearchAPI Google Flights Calendar response into dated, trustworthy tiles. */
export type CalendarFare={
 date:string;price:number;currency:'USD';source:'SearchAPI / Google Flights';
 observed:string;hasNoFlights?:boolean;
};
type CalendarEntry={departure?:unknown;return?:unknown;price?:unknown;has_no_flights?:unknown;is_lowest_price?:unknown};
type CalendarResult={calendar?:unknown;error?:unknown;search_metadata?:{status?:unknown;created_at?:unknown;request_url?:unknown}};
const dateOk=(s:string)=>/^\d{4}-\d{2}-\d{2}$/.test(s)&&!Number.isNaN(Date.parse(s+'T12:00:00Z'));
export const plusDays=(start:string,days:number)=>{
 const d=new Date(start+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+days);return d.toISOString().slice(0,10);
};
export function safeGoogleFlightUrl(raw:unknown):string|undefined{
 if(typeof raw!=='string')return;
 try{const u=new URL(raw);
  if(u.protocol==='https:'&&(u.hostname==='www.google.com'||u.hostname==='google.com')&&u.pathname.startsWith('/travel/flights'))return u.toString();
 }catch{}return;
}
export function normalizeFlightCalendar(input:unknown,start:string,days:number,returnDate?:string){
 const data=(input&&typeof input==='object'?input:{}) as CalendarResult;
 const arr=Array.isArray(data.calendar)?data.calendar as CalendarEntry[]:[];
 const end=plusDays(start,days-1),best=new Map<string,CalendarFare>();
 const observed=typeof data.search_metadata?.created_at==='string'?data.search_metadata.created_at:'Search time not supplied';
 for(const row of arr){
  const date=typeof row?.departure==='string'?row.departure:'';
  if(!dateOk(date)||date<start||date>end||row.has_no_flights===true)continue;
  if(returnDate&&row.return!==returnDate)continue;
  const price=Number(row.price);
  if(typeof row.price!=='number'||!Number.isFinite(price)||price<=0||price>500000)continue;
  const current=best.get(date);
  if(!current||price<current.price)best.set(date,{date,price,currency:'USD',source:'SearchAPI / Google Flights',observed});
 }
 return {fares:[...best.values()].sort((a,b)=>a.date.localeCompare(b.date)),
  googleFlightsUrl:safeGoogleFlightUrl(data.search_metadata?.request_url),
  searchedAt:observed};
}
