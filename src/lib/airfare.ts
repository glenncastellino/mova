export type RawFare={origin?:string;destination?:string;departure_at?:string;price?:number;airline?:string;transfers?:number;link?:string;return_at?:string;expires_at?:string};
export type Result={date:string;price:number;currency:'USD';source:'Travelpayouts/Aviasales';observed:'Recent user searches (up to 48 hours old)';airline?:string;transfers?:number;providerLink?:string};
export const iso=(s:string)=>/^\d{4}-\d{2}-\d{2}$/.test(s)&&!Number.isNaN(Date.parse(s+'T12:00:00Z'));
export const validReturn=(s:string,departure:string)=>iso(s)&&s>departure;
export function normalize(data:RawFare[],origin:string,destination:string,date:string,days:number,returnDate?:string){
 const last=new Date(date+'T12:00:00Z');last.setUTCDate(last.getUTCDate()+days-1);
 const until=last.toISOString().slice(0,10);
 const found=new Map<string,Result>();
 for(const f of data){
  const day=String(f.departure_at||'').slice(0,10),price=Number(f.price);
  if(returnDate&&String((f as RawFare&{return_at?:string}).return_at||'').slice(0,10)!==returnDate)continue;
  if(f.expires_at&&Number.isFinite(Date.parse(f.expires_at))&&Date.parse(f.expires_at)<Date.now())continue;
  if(!iso(day)||day<date||day>until||!Number.isFinite(price)||price<=0)continue;
  if(f.origin&&f.origin!==origin||f.destination&&f.destination!==destination)continue;
  const safeLink=typeof f.link==='string'&&f.link.startsWith('/search/')?'https://www.aviasales.com'+f.link:undefined;
  const result:Result={date:day,price,currency:'USD',source:'Travelpayouts/Aviasales',observed:'Recent user searches (up to 48 hours old)',airline:f.airline,transfers:f.transfers,providerLink:safeLink};
  if(!found.has(day)||price<found.get(day)!.price)found.set(day,result);
 }
 return [...found.values()].sort((a,b)=>a.date.localeCompare(b.date));
}
