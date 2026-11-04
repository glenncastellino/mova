import type {Rental} from './types';
import type {RealtyBuilding} from './realtyapi';
import {cached,isCoordinate,requestJson} from './net';

/**
 * Zillow data via the SAME RealtyAPI account/Worker runtime secret.
 * The default search uses RealtyAPI's Zillow AI search, as requested by the PM.
 * Structured coordinate search is a selectable mode; never run both automatically.
 */
type Obj=Record<string,unknown>;
const obj=(x:unknown):Obj=>x!==null&&typeof x==='object'&&!Array.isArray(x)?x as Obj:{};
const arr=(x:unknown):unknown[]=>Array.isArray(x)?x:[];
const str=(x:unknown):string=>typeof x==='string'?x.trim():typeof x==='number'?String(x):'';
const num=(x:unknown):number|null=>{
  if(typeof x==='number')return Number.isFinite(x)?x:null;
  if(typeof x!=='string')return null;
  const match=x.trim().replace(/,/g,'').match(/^\$?\s*(\d+(?:\.\d{1,2})?)(?:\s*(?:\/mo|per month|monthly))?$/i);
  if(!match)return null;
  const n=Number(match[1]);return Number.isFinite(n)?n:null;
};
const first=(...values:unknown[])=>values.find(v=>v!==null&&v!==undefined&&v!=='');
const address=(raw:Obj)=>{
  const a=obj(raw.address);
  return str(first(raw.streetAddress&&raw.city?str(raw.streetAddress)+' '+str(raw.city):undefined,
    typeof raw.address==='string'?raw.address:undefined,
    raw.formattedAddress,raw.addressString,raw.displayAddress,
    [first(a.streetAddress,a.street,a.line1),a.city,a.state,first(a.zipcode,a.zip,a.postalCode)].filter(Boolean).join(', ')));
};
const rentStatus=(raw:Obj):'rent'|'sale'|'unknown'=>{
 const listing=obj(raw.listing);
 const status=str(first(listing.listingStatus,listing.homeStatus,
   raw.listingStatus,raw.homeStatus,raw.status,raw.searchStatus)).toLowerCase().replace(/[\s_-]/g,'');
 if(!status)return 'unknown';
 if(/forsale|sold|pending|offmarket|auction/.test(status))return 'sale';
 return /forrent|rental|rent|lease/.test(status)?'rent':'unknown';
};
const loc=(raw:Obj):{lat:number;lon:number}|null=>{
 const coords=obj(raw.coordinates),geo=obj(raw.geo),map=obj(raw.map),addressPart=obj(raw.address);
 const latitude=first(raw.latitude,raw.lat,coords.latitude,coords.lat,geo.latitude,geo.lat,map.latitude,addressPart.latitude);
 const longitude=first(raw.longitude,raw.lon,raw.lng,coords.longitude,coords.lng,coords.lon,geo.longitude,geo.lng,map.longitude,addressPart.longitude);
 if(latitude===undefined||longitude===undefined)return null;
 const lat=Number(latitude),lon=Number(longitude);
 return isCoordinate(lat,lon)?{lat,lon}:null;
};
const askingPrice=(raw:Obj):number|null=>{
 const p=obj(raw.price),listing=obj(raw.listing),lp=obj(listing.price);
 const value=first(p.value,raw.unformattedPrice,typeof raw.price==='object'?undefined:raw.price,
   raw.listPrice,raw.rent,raw.monthlyRent,listing.listPrice,lp.value);
 const result=num(value);
 return result!==null&&result>=200&&result<100000?result:null;
};
const urlFor=(raw:Obj):string|undefined=>{
 const input=str(first(raw.detailUrl,raw.hdpUrl,raw.url,raw.propertyUrl,raw.listingUrl));
 if(!input)return undefined;
 try{
  const u=new URL(input.startsWith('/')?'https://www.zillow.com'+input:input);
  if(u.protocol==='https:'&&(u.hostname==='zillow.com'||u.hostname==='www.zillow.com'))return u.toString();
 }catch{}
 return undefined;
};
export type ZillowSearchMode='ai'|'coordinates';
export type ZillowResults={
 listings:Rental[];buildings:RealtyBuilding[];searchCount:number;checkedBuildings:number;
 source:'RealtyAPI';provider:'Zillow';searchMode:ZillowSearchMode;
};

/** A Zillow result is often { property: {zpid,address,price:{value},listing} }. */
export function normalizeZillowSearch(raw:unknown,minimumBedrooms:number):ZillowResults{
 const root=obj(raw),data=obj(root.data),results=obj(root.results);
 const options=[root.searchResults,data.searchResults,root.listings,data.listings,
  root.properties,data.properties,root.results,data.results,results.searchResults,results.listings];
 const items=options.map(arr).find(x=>x.length>0)||[];
 const listings:Rental[]=[],buildings:RealtyBuilding[]=[];
 const seen=new Set<string>();
 for(const item of items){
  const result=obj(item),p=obj(result.property);
  const house=Object.keys(p).length?p:result;
  if(rentStatus(house)==='sale'||rentStatus(result)==='sale')continue;
  const position=loc(house)||loc(result);
  if(!position)continue;
  const name=address(house)||address(result);
  if(!name)continue;
  const id=str(first(house.zpid,house.id,house.propertyId,result.zpid,result.id))||name;
  if(seen.has(id))continue;
  const beds=num(first(house.bedrooms,house.beds,result.bedrooms,result.beds));
  if(beds!==null&&beds<minimumBedrooms)continue;
  const price=askingPrice(house)??askingPrice(result);
  seen.add(id);
  const listingUrl=urlFor(house)||urlFor(result);
  const baths=num(first(house.bathrooms,house.baths,result.bathrooms));
  const sqft=num(first(house.livingArea,house.sqft,house.squareFeet,result.sqft));
  if(price!==null){
   listings.push({id:'zillow:'+id,address:name,...position,price,
    bedrooms:beds,bathrooms:baths,sqft,source:'RealtyAPI',
    status:'Zillow rental listing',url:listingUrl});
  }else{
   buildings.push({id:'zillow:'+id,name,address:name,...position,
    rentRange:'Price not displayed',bedRange:beds===null?'Bedrooms not displayed':beds+' bedrooms',
    source:'RealtyAPI',status:'Building range only'});
  }
 }
 return {listings,buildings,searchCount:items.length,checkedBuildings:0,
  source:'RealtyAPI',provider:'Zillow',searchMode:'ai'};
}
export function makeZillowAiPrompt(input:{location:string;minimumBedrooms:number;maxRent:number|null}):string{
 const where=input.location.trim().slice(0,120).replace(/[\n\r]/g,' ');
 if(!where)throw new Error('Location required for Zillow AI search');
 const bedrooms=Math.min(9,Math.max(0,Math.floor(input.minimumBedrooms)));
 const money=input.maxRent&&input.maxRent>0
  ?' with advertised monthly rent up to $'+Math.min(50000,Math.round(input.maxRent)):'';
 return bedrooms+' or more bedroom apartments, condos, townhouses and houses FOR RENT in '+where+money+
  '. Show active rental listings, not homes for sale. Return listing prices and coordinates where available.';
}
export async function fetchZillowRealtyListings(input:{
 location:string;lat:number;lon:number;minimumBedrooms:number;maxRent:number|null;mode?:ZillowSearchMode;
}):Promise<ZillowResults>{
 const key=process.env.REALTYAPI_KEY;
 if(!key||process.env.REALTYAPI_DISABLED==='true')throw new Error('RealtyAPI key missing or disabled');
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
  params.set('radius','12');
  params.set('listingStatus','For_Rent');
  if(input.minimumBedrooms>0)params.set('bedsRange','min:'+Math.floor(input.minimumBedrooms));
  if(input.maxRent&&input.maxRent>0)params.set('listPriceRange','max:'+Math.round(input.maxRent));
 }
 // One Zillow provider request per uncached explicit search, no AI-to-structured auto fallback.
 return cached('zillow:rentals:'+mode+':'+params.toString(),15*60*1000,async()=>{
  const raw=await requestJson(endpoint+'?'+params.toString(),
   {'x-realtyapi-key':key,'Accept':'application/json'},25000);
  // Reject completely incompatible payloads rather than silently reporting 0 homes.
  const root=obj(raw),data=obj(root.data);
  const recognizable=['searchResults','listings','properties','results'].some(k=>
   Array.isArray(root[k])||Array.isArray(data[k]))||Array.isArray(obj(root.results).searchResults);
  if(!recognizable)throw new Error('Unexpected Zillow search response schema');
  const result=normalizeZillowSearch(raw,input.minimumBedrooms);
  return {...result,searchMode:mode};
 });
}
