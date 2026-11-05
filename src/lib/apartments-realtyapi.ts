import type {Rental} from './types';
import type {RealtyBuilding} from './realtyapi';
import {cached,isCoordinate,requestJson} from './net';
import {bedroomIsMatch,type BedroomChoice} from './bedrooms';

/**
 * Apartments.com via RealtyAPI. Search data is NOT a unit quote: only
 * provider-reported, priced, identifiable units become ranked Rental rows.
 * Communities without unit-level evidence remain explicitly labelled leads.
 */
type Obj=Record<string,unknown>;
const obj=(v:unknown):Obj=>v&&typeof v==='object'&&!Array.isArray(v)?v as Obj:{};
const arr=(v:unknown):unknown[]=>Array.isArray(v)?v:[];
const str=(v:unknown)=>typeof v==='string'?v.trim():typeof v==='number'?String(v):'';
const first=(...xs:unknown[])=>xs.find(x=>x!==undefined&&x!==null&&x!=='');
function amount(v:unknown):number|null{
 if(typeof v==='number')return Number.isFinite(v)?v:null;
 if(typeof v!=='string')return null;
 const m=v.replace(/,/g,'').trim().match(/^\$?\s*(\d+(?:\.\d{1,2})?)\s*(?:\/mo|per month)?$/i);
 return m?Number(m[1]):null;
}
function money(v:unknown):number|null{const n=amount(v);return n!==null&&n>=200&&n<=30000?n:null}
function validUrl(v:unknown):string|undefined{
 const s=str(v);if(!s)return undefined;
 try{const u=new URL(s);return u.protocol==='https:'?u.toString():undefined}catch{return undefined}
}
function images(raw:Obj):string[]{
 const sources=[raw.photos,raw.images,raw.photoUrls,raw.gallery,raw.carouselPhotos,
  raw.image,raw.mainPhoto,raw.primaryPhoto,raw.photo,raw.imgSrc,raw.thumbnail];
 const found:unknown[]=sources.flatMap(v=>Array.isArray(v)?v:v?[v]:[]);
 return [...new Set(found.map(v=>{
  const p=obj(v);return validUrl(first(p.url,p.href,p.src,p.imageUrl,p.large,p.original,p.medium,p.full,v));
 }).filter((v):v is string=>Boolean(v)))].slice(0,10);
}
function address(r:Obj):string{
 const a=obj(r.address),street=first(a.lineOne,a.streetAddress,a.street,a.line1,r.streetAddress);
 const combined=[street,first(a.city,r.city),first(a.state,a.stateCode,r.state),first(a.zip,a.zipcode,a.postalCode,r.zipCode)].filter(Boolean).map(str).join(', ');
 return str(first(r.formattedAddress,r.oneLineAddress,r.fullAddress,typeof r.address==='string'?r.address:undefined))||combined;
}
function coordinate(raw:Obj):{lat:number;lon:number}|null{
 const geo=obj(first(raw.coordinates,raw.location,raw.geo,raw.latLong)),a=obj(raw.address);
 const lat=Number(first(raw.latitude,raw.lat,geo.latitude,geo.lat,a.latitude,a.lat));
 const lon=Number(first(raw.longitude,raw.lon,raw.lng,geo.longitude,geo.lon,geo.lng,a.longitude,a.lon,a.lng));
 return isCoordinate(lat,lon)?{lat,lon}:null;
}
function listingLink(raw:Obj,key:string):string|undefined{
 const url=validUrl(first(raw.url,raw.listingUrl,raw.propertyUrl,raw.detailUrl,raw.detailsUrl));
 if(url&&new URL(url).hostname.endsWith('apartments.com'))return url;
 return key&&/^[A-Za-z0-9]+$/.test(key)?undefined:undefined; // never invent listing URLs
}
function features(r:Obj):string[]{
 const names=[...arr(r.amenities),...arr(r.amenityNames),...arr(r.features)];
 return [...new Set(names.map(x=>typeof x==='string'?x:str(first(obj(x).name,obj(x).label))).filter(Boolean))].slice(0,12);
}
function extract(payload:unknown):unknown[]{
 const root=obj(payload),data=obj(root.data),results=obj(root.results);
 const candidates=[root.searchResults,data.searchResults,root.listings,data.listings,
  root.properties,data.properties,root.results,data.results,results.listings,results.properties,
  root.items,data.items];
 const found=candidates.find(Array.isArray);
 if(!found)throw new Error('Unexpected Apartments.com response structure: no listings array');
 return arr(found);
}
const beds=(v:unknown):number|null=>{
 const n=amount(v);return n!==null&&Number.isInteger(n)&&n>=0&&n<=20?n:null;
};
const accepts=(v:number|null,choice:BedroomChoice)=>v!==null&&bedroomIsMatch(v,choice);
export type ApartmentSearchData={
 listings:Rental[];buildings:RealtyBuilding[];unmapped:Array<{id:string;address:string;price:number|null;bedrooms:number|null;url?:string}>;
 diagnostics:{providerCount:number;matched:number;unmapped:number;excludedForSale:number;excludedTooFewBeds:number;excludedNoAddress:number;duplicates:number;excludedBedroomChoice:number};
};
export function normalizeApartmentsSearch(payload:unknown,choice:BedroomChoice):ApartmentSearchData{
 const rows=extract(payload),listings:Rental[]=[],buildings:RealtyBuilding[]=[],unmapped:ApartmentSearchData['unmapped']=[];
 const seen=new Set<string>(),seenBuildings=new Set<string>();
 const diag={providerCount:rows.length,matched:0,unmapped:0,excludedForSale:0,excludedTooFewBeds:0,excludedNoAddress:0,duplicates:0,excludedBedroomChoice:0};
 for(const entry of rows){
  const outer=obj(entry),inner=obj(first(outer.property,outer.listing,outer.propertyInfo));
  const p=Object.keys(inner).length?{...outer,...inner}:outer;
  const name=str(first(p.name,p.propertyName,p.buildingName,p.title))||'Rental community';
  const addr=address(p)||address(outer);
  if(!addr){diag.excludedNoAddress++;continue}
  const key=str(first(p.listingKey,p.propertyId,p.id,outer.listingKey))||addr;
  if(seenBuildings.has(key)){diag.duplicates++;continue}seenBuildings.add(key);
  const pos=coordinate(p)||coordinate(outer),url=listingLink(p,key)||listingLink(outer,key);
  const pic=[...new Set([...images(p),...images(outer)])].slice(0,10);
  const amenities=features(p),buildingBeds=str(first(p.bedRange,p.bedroomRange,p.bedsRange));
  const rentLabel=str(first(p.rentRange,p.priceRange,p.priceText,p.formattedPrice,
   p.startingRent,p.minRent,p.price));
  const pools=[...arr(p.availableUnits),...arr(p.units),...arr(p.availabilities),
   ...arr(obj(p.availability).units)];
  let added=0;
  for(const rawUnit of pools){
   const u=obj(rawUnit),unitName=str(first(u.unitNumber,u.unitName,u.unitId,u.unit));
   if(!unitName||u.isAvailable===false)continue; // building floorplan without real unit ID is not a listing
   const count=beds(first(u.bedrooms,u.beds)),price=money(first(u.askingRent,u.monthlyRent,u.rent,u.price));
   if(!accepts(count,choice)||price===null)continue;
   const uid='apartments:'+key+':'+unitName;
   if(seen.has(uid))continue;seen.add(uid);
   if(!pos){unmapped.push({id:uid,address:addr,price,bedrooms:count,url});diag.unmapped++;continue}
   const date=str(first(u.availableFrom,u.availableDate,u.moveInDate));
   listings.push({id:uid,address:addr,lat:pos.lat,lon:pos.lon,price,bedrooms:count,
    bathrooms:amount(first(u.bathrooms,u.baths)),sqft:amount(first(u.squareFeet,u.sqft)),
    status:'Provider-listed unit (verify availability)',source:'RealtyAPI',propertyName:name,
    photos:pic,amenities,providerName:'Apartments.com',rentDisclosure:'asking',
    unitLabel:unitName,url,availableDate:/^\d{4}-\d{2}-\d{2}/.test(date)?date.slice(0,10):undefined});
   added++;
  }
  if(added) {diag.matched+=added;continue}
  if(!pos){unmapped.push({id:'apartments:'+key,address:addr,price:null,bedrooms:null,url});diag.unmapped++;continue}
  buildings.push({id:'apartments:'+key,name,address:addr,...pos,source:'RealtyAPI',status:'Building range only',
   rentRange:rentLabel||'Price not verified',bedRange:buildingBeds||'Bedrooms require verification',
   amenities,photos:pic,url,providerName:'Apartments.com',matchesSearch:true});
  diag.matched++;
 }
 return {listings,buildings,unmapped,diagnostics:diag};
}
export async function fetchApartmentsRealtyListings(city:string,choice:BedroomChoice):Promise<ApartmentSearchData>{
 const key=process.env.REALTYAPI_KEY;
 if(!key||process.env.REALTYAPI_DISABLED==='true')throw new Error('RealtyAPI key unavailable');
 const filter=choice==='studio'?'min:0,max:0':choice==='4plus'?'min:4':
  'min:'+choice+',max:'+choice;
 const params=new URLSearchParams({location:city.slice(0,120),page:'1',resultCount:'60',
  bedRange:filter,sortOrder:'Default'});
 return cached('apartments:rentals:v1:'+params.toString(),15*60*1000,async()=>{
  const raw=await requestJson('https://apartments.realtyapi.io/search/bylocation?'+params,
   {'x-realtyapi-key':key,Accept:'application/json'},25000);
  return normalizeApartmentsSearch(raw,choice);
 });
}
