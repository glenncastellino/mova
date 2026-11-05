import type {Rental} from './types';
import {cached,requestJson,isCoordinate} from './net';

export type RealtyBuilding={
  id:string;name:string;address:string;lat:number;lon:number;
  rentRange:string;bedRange:string;source:'RealtyAPI';status:'Building range only';
  availabilityText?:string;hasAvailabilities?:boolean;amenities?:string[];phone?:string;url?:string;
  photos?:string[];providerName?:'Zillow'|'Apartments.com';matchesSearch?:boolean;
};
type Obj=Record<string,unknown>;
const object=(x:unknown):Obj=>x!==null&&typeof x==='object'&&!Array.isArray(x)?x as Obj:{};
const array=(x:unknown):unknown[]=>Array.isArray(x)?x:[];
const text=(x:unknown)=>typeof x==='string'?x.trim():'';
const decimal=(x:unknown):number|null=>{
  if(typeof x==='number')return Number.isFinite(x)?x:null;
  if(typeof x!=='string'||!/^\s*\$?[\d,]+(?:\.\d{1,2})?\s*$/.test(x))return null;
  const n=Number(x.replace(/[$,\s]/g,''));return Number.isFinite(n)?n:null;
};
const validDate=(x:unknown)=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}/.test(x)&&Number.isFinite(Date.parse(x.slice(0,10)+'T00:00:00Z'))?x.slice(0,10):undefined;
const loc=(x:Obj)=>{
  const a=object(x.address);
  const parts=[a.lineOne||a.streetAddress||a.street||a.line1,a.city,a.state||a.stateCode,a.postalCode||a.zip].filter(Boolean).map(String);
  return text(x.oneLineAddress)||text(x.formattedAddress)||text(x.address)||parts.join(', ');
};
export function realtyBuilding(x:unknown):RealtyBuilding|null{
  const v=object(x),lat=Number(v.latitude??v.lat),lon=Number(v.longitude??v.lon),key=text(v.listingKey??v.listingId);
  if(!key||!isCoordinate(lat,lon))return null;
  return {id:key,name:text(v.name)||loc(v)||'Rental building',
    address:loc(v)||text(v.name)||'Address not provided',lat,lon,
    rentRange:text(v.rentRange)||text(v.priceRange)||'Price range unavailable',
    bedRange:typeof v.bedRange==='string'?v.bedRange:'Bedrooms must be verified',
    availabilityText:text(v.availabilityText)||undefined,
    hasAvailabilities:typeof v.hasAvailabilities==='boolean'?v.hasAvailabilities:undefined,
    amenities:array(v.amenityNames).filter((a):a is string=>typeof a==='string').slice(0,8),
    phone:text(v.phone)||undefined,
    status:'Building range only',source:'RealtyAPI'};
}
/** Strictly reject property-level starting rents and ranges as unit quotes. */
export function normalizeRealtyUnits(raw:unknown,building:RealtyBuilding,minimumBeds:number):Rental[]{
  const root=object(raw),nested=object(root.data);
  const sections=[root.availabilities,nested.availabilities,root.units,nested.units,
    root.availableUnits,nested.availableUnits,root.results,nested.results];
  const pools:unknown[]=sections.flatMap(array);
  // Some APIs group units inside floorplans. Only a real units/availableUnits child is accepted.
  for(const group of sections.flatMap(array)){
    const g=object(group);
    pools.push(...array(g.units),...array(g.availableUnits));
  }
  const out:Rental[]=[];
  const seen=new Set<string>();
  for(const value of pools){
    const row=object(value);
    const hasUnitEvidence=Boolean(text(row.unitNumber)||text(row.unitName)||text(row.unitId)||text(row.unit)||text(row.availableFrom)||text(row.availableDate)||row.isAvailable===true);
    if(!hasUnitEvidence||row.isAvailable===false)continue;
    const price=decimal(row.rent)??decimal(row.askingRent)??decimal(row.price)??decimal(row.monthlyRent);
    const beds=decimal(row.beds)??decimal(row.bedrooms);
    if(price===null||price<=0||price>100000||beds===null||!Number.isInteger(beds)||beds<minimumBeds)continue;
    const id=text(row.unitId)||text(row.unitNumber)||text(row.unitName)||text(row.unit)||'';
    if(!id||seen.has(id))continue;seen.add(id);
    const sqft=decimal(row.squareFeet)??decimal(row.sqft);
    const baths=decimal(row.baths)??decimal(row.bathrooms);
    out.push({id:'realty:'+building.id+':'+id,address:building.address+' · Unit '+id,
      lat:building.lat,lon:building.lon,price,bedrooms:beds,bathrooms:baths,
      sqft,source:'RealtyAPI',status:'Provider-listed unit (unconfirmed)',
      availableDate:validDate(row.availableFrom)||validDate(row.availableDate)||validDate(row.moveInDate)});
  }
  return out;
}
export async function fetchRealtyListings(input:{
  location:string;lat:number;lon:number;minimumBedrooms:number;maxRent:number|null;maxDetails?:number
}):Promise<{listings:Rental[];buildings:RealtyBuilding[];checkedBuildings:number;searchCount:number;source:'RealtyAPI'}>{
  const key=process.env.REALTYAPI_KEY;
  if(!key||process.env.REALTYAPI_DISABLED==='true')throw new Error('RealtyAPI key missing or explicitly disabled');
  // Listing discovery costs 1 call. Unit-detail calls are DISABLED by default.
  // The public site must not spend three extra credits on every search automatically.
  const maximum=process.env.REALTYAPI_DETAILS_ENABLED==='true'
    ?Math.min(3,Math.max(0,Math.floor(input.maxDetails??3))):0;
  // One search + at most 4 detail calls per unique uncached city/bedroom/rent combination.
  const city=input.location.trim().slice(0,120);
  if(!city)throw new Error('A valid destination is required');
  const geoOk=isCoordinate(input.lat,input.lon);
  const q=new URLSearchParams({page:'1',resultCount:'100',propertyType:'Apartment',
    bedRange:'min:'+Math.max(0,Math.min(9,Math.floor(input.minimumBedrooms)))});
  if(geoOk){
    q.set('latitude',input.lat.toFixed(5));q.set('longitude',input.lon.toFixed(5));q.set('radius','12');
  }else{q.set('location',city)}
  if(input.maxRent&&input.maxRent>0)q.set('priceRange','max:'+Math.min(50000,Math.ceil(input.maxRent)));
  const searchUrl='https://apartments.realtyapi.io/search/'+(geoOk?'bycoordinates':'bylocation')+'?'+q.toString();
  return cached('realty:list:'+q.toString()+':'+maximum,15*60*1000,async()=>{
    const result=object(await requestJson(searchUrl,{'x-realtyapi-key':key,'Accept':'application/json'},18000));
    const nested=object(result.data);
    const rawBuildings=array(result.searchResults).length?array(result.searchResults):
      array(nested.searchResults).length?array(nested.searchResults):
      array(result.listings).length?array(result.listings):
      array(result.results);
    const buildings=rawBuildings.map(realtyBuilding).filter((x):x is RealtyBuilding=>Boolean(x));
    const listings:Rental[]=[];
    let checkedBuildings=0;
    for(const b of buildings.slice(0,maximum)){
      try{
        const d=await requestJson('https://apartments.realtyapi.io/details/availabilities?'+
          new URLSearchParams({listingKey:b.id}),{'x-realtyapi-key':key,'Accept':'application/json'},15000);
        listings.push(...normalizeRealtyUnits(d,b,input.minimumBedrooms));
      }catch{/* Provider error does not fabricate available units. */}
      checkedBuildings++;
    }
    return {listings,buildings,checkedBuildings,searchCount:buildings.length,source:'RealtyAPI' as const};
  });
}
