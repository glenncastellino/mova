import type {Rental} from './types';
import type {RealtyBuilding} from './realtyapi';
import {cached,isCoordinate,requestJson} from './net';

type Obj=Record<string,unknown>;
const object=(x:unknown):Obj=>x!==null&&typeof x==='object'&&!Array.isArray(x)?x as Obj:{};
const array=(x:unknown):unknown[]=>Array.isArray(x)?x:[];
const string=(x:unknown)=>typeof x==='string'?x.trim():typeof x==='number'?String(x):'';
const first=(...values:unknown[])=>values.find(v=>v!==undefined&&v!==null&&v!=='');
const number=(x:unknown):number|null=>{
  if(typeof x==='number')return Number.isFinite(x)?x:null;
  if(typeof x!=='string')return null;
  const m=x.trim().replace(/,/g,'').match(/^(?:from\s*)?\$?\s*(\d+(?:\.\d{1,2})?)\s*(?:\+|\/mo|per month|monthly)?$/i);
  if(!m)return null;
  const n=Number(m[1]);return Number.isFinite(n)?n:null;
};
/** Zillow sometimes reports studio bedrooms as text rather than numeric 0. */
export function parseBedrooms(value:unknown):number|null{
 if(typeof value==='number')return Number.isInteger(value)&&value>=0&&value<=20?value:null;
 if(typeof value!=='string')return null;
 const text=value.trim().toLowerCase();
 if(text==='studio'||text==='efficiency'||text==='0 bd'||text==='0 bed'||text==='0 beds'||text==='0 bedrooms')return 0;
 const m=text.match(/^(\d{1,2})(?:\s*(?:bed(?:room)?s?|bd|br))?$/);
 if(!m)return null;
 const beds=Number(m[1]);return beds<=20?beds:null;
}
const address=(raw:Obj):string=>{
  const a=object(raw.address);
  const text=first(raw.formattedAddress,raw.addressString,raw.displayAddress,raw.fullAddress,
    raw.streetAddress&&raw.city?[raw.streetAddress,raw.city,raw.state].filter(Boolean).join(', '):undefined);
  if(text)return string(text);
  if(typeof raw.address==='string')return raw.address.trim();
  return [first(a.streetAddress,a.street,a.lineOne,a.line1),a.city,first(a.state,a.stateCode),
    first(a.zipcode,a.zip,a.postalCode)].filter(Boolean).map(string).join(', ');
};
const coords=(r:Obj):{lat:number;lon:number}|null=>{
  const v=object(first(r.coordinates,r.location,r.latLong,r.geo,r.map)),a=object(r.address);
  const latitude=first(r.latitude,r.lat,v.latitude,v.lat,a.latitude,a.lat);
  const longitude=first(r.longitude,r.longitudeValue,r.lng,r.lon,v.longitude,v.lng,v.lon,a.longitude,a.lng);
  if(latitude===undefined||longitude===undefined)return null;
  const lat=Number(latitude),lon=Number(longitude);
  return isCoordinate(lat,lon)?{lat,lon}:null;
};
const status=(r:Obj):'rent'|'sale'|'unknown'=>{
  const nested=object(r.listing);
  const v=string(first(nested.listingStatus,nested.homeStatus,r.listingStatus,
    r.homeStatus,r.status,r.searchStatus,r.listingType)).toLowerCase().replace(/[\s_-]/g,'');
  if(/forsale|sold|pending|offmarket|auction/.test(v))return 'sale';
  if(/forrent|rental|rent|lease/.test(v))return 'rent';
  return 'unknown';
};
const priceInfo=(r:Obj):{amount:number|null;display:string}=>{
  const p=object(r.price),listing=object(r.listing),lp=object(listing.price);
  const value=first(p.value,p.amount,p.rent,r.unformattedPrice,
    typeof r.price==='object'?undefined:r.price,r.listPrice,r.rent,r.monthlyRent,
    listing.listPrice,lp.value);
  const display=string(first(r.priceText,r.priceDisplay,r.formattedPrice,
    p.formattedValue,p.display,p.formatted,p.text,typeof r.price==='string'?r.price:undefined));
  const amount=number(value)??number(display);
  return {amount:amount!==null&&amount>=200&&amount<100000?amount:null,display};
};
/** Photos appear under different property envelopes in RealtyAPI search results. */
const validPhoto=(v:unknown):string|undefined=>{
 const s=string(v);try{const u=new URL(s);return u.protocol==='https:'?u.toString():undefined}catch{return undefined}
};
const photos=(r:Obj):string[]=>{
 const raw=[r.imgSrc,r.image,r.imageUrl,r.mainPhoto,r.primaryPhoto,r.photos,r.carouselPhotos,r.imageUrls,r.gallery];
 const out:unknown[]=raw.flatMap(v=>Array.isArray(v)?v:v?[v]:[]);
 return [...new Set(out.map(v=>{
  const o=object(v);return validPhoto(first(o.url,o.src,o.imageUrl,o.href,o.photoUrl,v));
 }).filter((x):x is string=>Boolean(x)))].slice(0,10);
};
const propertyName=(r:Obj)=>string(first(r.buildingName,r.propertyName,r.communityName,r.name,r.title));
const amenityNames=(r:Obj):string[]=>array(first(r.amenityNames,r.amenities,r.features)).map(v=>
 typeof v==='string'?v:string(first(object(v).name,object(v).label))).filter(Boolean).slice(0,12);
const sourceUrl=(r:Obj):string|undefined=>{
  const v=string(first(r.detailUrl,r.hdpUrl,r.url,r.propertyUrl,r.listingUrl));
  if(!v)return undefined;
  try{
    const u=new URL(v.startsWith('/')?'https://www.zillow.com'+v:v);
    if(u.protocol==='https:'&&['zillow.com','www.zillow.com'].includes(u.hostname))return u.toString();
  }catch{}
  return undefined;
};
export type ZillowSearchMode='ai'|'coordinates';
export type UnmappedZillowListing={id:string;address:string;price:number|null;bedrooms:number|null;url?:string};
export type ZillowDiagnostics={
  providerCount:number;matched:number;unmapped:number;excludedForSale:number;
  excludedTooFewBeds:number;excludedNoAddress:number;duplicates:number;
  excludedOutsideArea?:number;excludedBedroomChoice?:number;rawTotalMatching?:number;
};
export type ZillowResults={
  listings:Rental[];buildings:RealtyBuilding[];unmapped:UnmappedZillowListing[];
  searchCount:number;checkedBuildings:number;diagnostics:ZillowDiagnostics;
  source:'RealtyAPI';provider:'Zillow';searchMode:ZillowSearchMode;
};
/** Prefer the provider's searchResults, but support both envelopes and common Zillow props format. */
export function extractZillowResults(payload:unknown):{items:unknown[];total?:number;recognized:boolean}{
  const root=object(payload),data=object(root.data),result=object(root.results);
  const blocks=[root.searchResults,data.searchResults,result.searchResults,
    root.listings,data.listings,root.properties,data.properties,
    root.props,data.props,root.results,data.results];
  const found=blocks.find(Array.isArray);
  const total=number(first(object(root.resultsCount).totalMatchingCount,
    object(data.resultsCount).totalMatchingCount,root.totalResultCount,root.totalCount));
  return {items:found?array(found):[],total:total??undefined,recognized:Boolean(found)};
}
export function normalizeZillowSearch(payload:unknown,minimumBedrooms:number):ZillowResults{
  const extracted=extractZillowResults(payload);
  const listings:Rental[]=[],buildings:RealtyBuilding[]=[],unmapped:UnmappedZillowListing[]=[];
  const diagnostics:ZillowDiagnostics={providerCount:extracted.items.length,matched:0,unmapped:0,
    excludedForSale:0,excludedTooFewBeds:0,excludedNoAddress:0,duplicates:0,rawTotalMatching:extracted.total};
  const seen=new Set<string>();
  for(const item of extracted.items){
    const outer=object(item),home=object(first(outer.property,outer.homeInfo,object(outer.hdpData).homeInfo));
    const r=Object.keys(home).length?home:outer;
    if(status(r)==='sale'||status(outer)==='sale'){diagnostics.excludedForSale++;continue}
    const name=address(r)||address(outer);
    if(!name){diagnostics.excludedNoAddress++;continue}
    const bed=parseBedrooms(first(r.bedrooms,r.beds,outer.bedrooms,outer.beds));
    if(bed!==null&&bed<minimumBedrooms){diagnostics.excludedTooFewBeds++;continue}
    const zpid=string(first(r.zpid,r.id,r.propertyId,outer.zpid,outer.id))||name;
    if(seen.has(zpid)){diagnostics.duplicates++;continue}seen.add(zpid);
    const id='zillow:'+zpid,position=coords(r)||coords(outer);
    const money=priceInfo(r).amount??priceInfo(outer).amount;
    const link=sourceUrl(r)||sourceUrl(outer);
    const baths=number(first(r.bathrooms,r.baths,outer.bathrooms));
    const sqft=number(first(r.livingArea,r.sqft,r.squareFeet,outer.sqft));
    if(!position){
      unmapped.push({id,address:name,price:money,bedrooms:bed,url:link});
      diagnostics.unmapped++;continue;
    }
    if(money!==null){
      listings.push({id,address:name,...position,price:money,
        bedrooms:bed,bathrooms:baths,sqft,source:'RealtyAPI',
        status:'Zillow rental listing',url:link,providerName:'Zillow',rentDisclosure:'asking',
        propertyName:propertyName(r)||propertyName(outer)||name,
        photos:[...new Set([...photos(r),...photos(outer)])],
        amenities:[...new Set([...amenityNames(r),...amenityNames(outer)])]});
    }else{
      buildings.push({id,name,address:name,...position,rentRange:'Price not displayed',
        bedRange:bed===null?'Bedrooms not displayed':bed+' bedrooms',url:link,
        source:'RealtyAPI',status:'Building range only',providerName:'Zillow',
        photos:[...new Set([...photos(r),...photos(outer)])],
        amenities:[...new Set([...amenityNames(r),...amenityNames(outer)])]});
    }
    diagnostics.matched++;
  }
  return {listings,buildings,unmapped,diagnostics,searchCount:extracted.items.length,
    checkedBuildings:0,source:'RealtyAPI',provider:'Zillow',searchMode:'ai'};
}
/** Intentionally a short query. Salary-based affordability is used to rank, not exclude. */
export function makeZillowAiPrompt(input:{location:string;minimumBedrooms:number;maxRent:number|null}):string{
  const city=input.location.trim().replace(/[\n\r]/g,' ').slice(0,120);
  if(!city)throw new Error('City is required');
  const beds=Math.min(9,Math.max(0,Math.floor(input.minimumBedrooms)));
  return beds===0?'studio apartments for rent in '+city:
    beds>=4?'4 or more bedroom homes for rent in '+city:
    beds+' bedroom homes for rent in '+city;
}
export async function fetchZillowRealtyListings(input:{
  location:string;lat:number;lon:number;minimumBedrooms:number;maxRent:number|null;mode?:ZillowSearchMode;
}):Promise<ZillowResults>{
  const key=process.env.REALTYAPI_KEY;
  if(!key||process.env.REALTYAPI_DISABLED==='true')throw new Error('RealtyAPI key is missing or disabled');
  const mode=input.mode||'ai',params=new URLSearchParams({page:'1'});
  let endpoint:string;
  if(mode==='ai'){
    endpoint='https://zillow.realtyapi.io/search/byaiprompt';
    params.set('ai_search_prompt',makeZillowAiPrompt(input));
  }else{
    if(!isCoordinate(input.lat,input.lon))throw new Error('Valid coordinates required');
    endpoint='https://zillow.realtyapi.io/search/bycoordinates';
    params.set('latitude',input.lat.toFixed(5));
    params.set('longitude',input.lon.toFixed(5));
    params.set('radius','20');
    params.set('listingStatus','For_Rent');
  }
  return cached('zillow:rentals:v2:'+mode+':'+params.toString(),15*60*1000,async()=>{
    const raw=await requestJson(endpoint+'?'+params.toString(),
      {'x-realtyapi-key':key,'Accept':'application/json'},25000);
    const extracted=extractZillowResults(raw);
    if(!extracted.recognized)throw new Error('Unexpected Zillow response layout');
    return {...normalizeZillowSearch(raw,input.minimumBedrooms),searchMode:mode};
  });
}
