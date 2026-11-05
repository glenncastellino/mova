import type {Rental} from './types';
import type {RealtyBuilding} from './realtyapi';

export type ShortlistedApartment={
 id:string;cityKey:string;name:string;address:string;lat:number;lon:number;
 priceLabel:string;bedLabel:string;url?:string;
};
export const SHORTLIST_KEY='mova-apartment-shortlist-v1';
const validCoord=(lat:number,lon:number)=>Number.isFinite(lat)&&Number.isFinite(lon)&&Math.abs(lat)<=90&&Math.abs(lon)<=180;
export function apartmentUrl(url?:string):string|undefined{
 try{const u=new URL(url||'');return u.protocol==='https:'&&(u.hostname==='apartments.com'||u.hostname.endsWith('.apartments.com'))?u.href:undefined}
 catch{return undefined}
}
export function fromBuilding(b:RealtyBuilding,cityKey:string):ShortlistedApartment{
 return {id:b.id,cityKey,name:b.name,address:b.address,lat:b.lat,lon:b.lon,
  priceLabel:b.rentRange||'See rent on Apartments.com',bedLabel:b.bedRange||'Explore floorplans',url:apartmentUrl(b.url)};
}
export function fromRental(r:Rental,cityKey:string):ShortlistedApartment{
 return {id:r.id,cityKey,name:r.propertyName||r.address,address:r.address,lat:r.lat,lon:r.lon,
  priceLabel:r.price>0?'$'+r.price.toLocaleString('en-US')+'/month':'See rent on Apartments.com',
  bedLabel:r.bedrooms===0?'Studio':r.bedrooms===1?'1 bed':r.bedrooms===null?'Explore floorplans':r.bedrooms+' beds',
  url:apartmentUrl(r.url)};
}
/** Persist only basic user-chosen apartment information. Never save Google Places POIs. */
export function normalizeShortlist(raw:unknown):ShortlistedApartment[]{
 if(!Array.isArray(raw))return [];
 const seen=new Set<string>(),out:ShortlistedApartment[]=[];
 for(const x of raw){
  if(!x||typeof x!=='object')continue;
  const a=x as Partial<ShortlistedApartment>;
  if(typeof a.id!=='string'||a.id.length>180||!a.id||typeof a.cityKey!=='string'||a.cityKey.length>180||
    !a.cityKey||typeof a.name!=='string'||!a.name||typeof a.address!=='string'||!a.address||
    !validCoord(Number(a.lat),Number(a.lon))||seen.has(a.id+'|'+a.cityKey))continue;
  seen.add(a.id+'|'+a.cityKey);
  out.push({id:a.id,cityKey:a.cityKey,name:a.name.slice(0,160),address:a.address.slice(0,230),
   lat:Number(a.lat),lon:Number(a.lon),priceLabel:String(a.priceLabel||'See current rent').slice(0,90),
   bedLabel:String(a.bedLabel||'Floorplans on Apartments.com').slice(0,90),
   url:apartmentUrl(a.url)});
  if(out.length===40)break;
 }
 return out;
}
export function toggleShortlist(existing:ShortlistedApartment[],item:ShortlistedApartment):ShortlistedApartment[]{
 const same=(x:ShortlistedApartment)=>x.id===item.id&&x.cityKey===item.cityKey;
 return existing.some(same)?existing.filter(x=>!same(x)):[item,...existing].slice(0,40);
}

/** Use the genuine provider URL when present; otherwise offer a clearly labeled
 * Apartments.com-scoped search rather than inventing a property URL. */
export function providerHandoff(name:string,address:string,url?:string):{url:string;exact:boolean}{
 const exact=apartmentUrl(url);
 return exact?{url:exact,exact:true}:{
  url:'https://www.google.com/search?q='+encodeURIComponent('site:apartments.com '+name+' '+address),exact:false
 };
}
