/** Sanitize SearchAPI booking offers before allowing a provider-supplied Google handoff. */
export type BookingOption={seller:string;price:number|null;fareType:string;fields:{name:string;value:string}[];action:string|null;notes:string[]};
type Raw={book_with?:unknown;price?:unknown;fare_type?:unknown;option_title?:unknown;extensions?:unknown;
 baggage_prices?:unknown;booking_request?:{url?:unknown;post_data?:unknown}};
export function safeGooglePost(req:unknown):{action:string;fields:{name:string;value:string}[]}|null{
 if(!req||typeof req!=='object')return null;
 const data=req as {url?:unknown;post_data?:unknown};
 if(typeof data.url!=='string'||typeof data.post_data!=='string'||data.post_data.length>12000)return null;
 try{
  const u=new URL(data.url);
  if(u.protocol!=='https:'||u.hostname!=='www.google.com'||u.pathname!=='/travel/clk/f'||u.search||u.hash)return null;
  const vals=new URLSearchParams(data.post_data);
  const entries=[...vals.entries()].map(([name,value])=>({name,value}));
  if(entries.length===0||entries.length>20||!entries.some(x=>x.name==='u')||entries.some(x=>x.name.length>40||x.value.length>12000||!/^[a-zA-Z0-9_-]+$/.test(x.name)))return null;
  return {action:u.toString(),fields:entries};
 }catch{return null}
}
export function normalizeBookingOptions(raw:unknown):BookingOption[]{
 const a=(raw&&typeof raw==='object'?raw:{}) as {booking_options?:unknown};
 const options=Array.isArray(a.booking_options)?a.booking_options as Raw[]:[];
 return options.slice(0,8).map(o=>{
  const target=safeGooglePost(o.booking_request);
  const notes=[...(Array.isArray(o.baggage_prices)?o.baggage_prices:[]),
   ...(Array.isArray(o.extensions)?o.extensions:[])].filter((x):x is string=>typeof x==='string').slice(0,4);
  return {seller:typeof o.book_with==='string'?o.book_with:'Booking provider',
   price:typeof o.price==='number'&&Number.isFinite(o.price)?o.price:null,
   fareType:typeof o.fare_type==='string'?o.fare_type:typeof o.option_title==='string'?o.option_title:'',
   fields:target?.fields||[],action:target?.action||null,notes};
 });
}
