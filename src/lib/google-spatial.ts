import {haversine} from './planning';
import type {Coord} from './types';
import type {RentalCriterion} from './rental-preferences';
import {getGooglePlaceTypes} from './places-taxonomy';

export type AmenityKind=Exclude<RentalCriterion,'commute'>;
export type PlaceZone={kind:AmenityKind;center:Coord;radiusKm:number;returned:number;limited:boolean};
export type GoogleSpatialPoi={id:string;kind:AmenityKind;lat:number;lon:number;name?:string;source:'Google Places'};
export type GoogleSpatialResult={
 status:'live'|'partial'|'unavailable'|'not_configured'|'not_needed';
 source:'Google Places (New)';pois:GoogleSpatialPoi[];coverage:PlaceZone[];
 requested:number;succeeded:number;failed:number;centers:number;
 categories:AmenityKind[];notice:string;
};
export type NearbyJob={kind:AmenityKind;center:Coord;radiusMeters:number;types:string[]};
/** Cost safety: adapt the number of rental-centered neighborhoods to category count (20 requests maximum).
 * Search areas follow the actual rental point cloud, not an arbitrary office/city exclusion.
 * Every candidate is assigned to its nearest search neighborhood; the budget limits requests, not apartment eligibility.
 */
export const MAX_GOOGLE_SEARCHES=20;
const MAX_NEIGHBORHOODS=MAX_GOOGLE_SEARCHES;
const centerOf=(pts:Coord[]):Coord=>{
 const lat=[...pts].map(p=>p.lat).sort((a,b)=>a-b),lon=[...pts].map(p=>p.lon).sort((a,b)=>a-b);
 return {lat:lat[Math.floor(lat.length/2)],lon:lon[Math.floor(lon.length/2)]};
};
const valid=(x:Coord)=>Number.isFinite(x.lat)&&Number.isFinite(x.lon)&&Math.abs(x.lat)<=90&&Math.abs(x.lon)<=180;
const rounded=(n:number)=>Math.round(n*100000)/100000;
export function planGoogleSpatialQueries(rawPoints:Coord[],rawKinds:RentalCriterion[]):NearbyJob[]{
 const points=rawPoints.filter(valid).slice(0,60);
 const kinds=[...new Set(rawKinds.filter((k):k is AmenityKind=>k!=='commute'&&Boolean(getGooglePlaceTypes(k))))].slice(0,5);
 if(!points.length||!kinds.length)return [];
 const centers:Coord[]=[centerOf(points)];
 const maxCenters=Math.min(MAX_NEIGHBORHOODS,Math.floor(MAX_GOOGLE_SEARCHES/kinds.length),points.length);
 // Adaptive k-center: add neighborhoods only when existing centers are too far
 // to describe localized services. This is NOT a rental exclusion threshold.
 while(centers.length<maxCenters){
  const distances=points.map(p=>Math.min(...centers.map(c=>haversine(p,c))));
  const far=Math.max(...distances);
  // Dense cities can exhaust Google's 20-result cap within a few blocks.
  // Create distinct rental-centered search neighborhoods ~1 km apart so
  // places are sampled near homes, not just near one broad city centroid.
  if(far<=1.0)break;
  const point=points[distances.indexOf(far)];
  if(centers.some(c=>haversine(c,point)<.05))break;
  centers.push(point);
 }
 const groups=centers.map(()=>[] as Coord[]);
 for(const p of points){
  let best=0;
  for(let i=1;i<centers.length;i++)if(haversine(p,centers[i])<haversine(p,centers[best]))best=i;
  groups[best].push(p);
 }
 const jobs:NearbyJob[]=[];
 for(const kind of kinds){
  const types=[...(getGooglePlaceTypes(kind)||[])].slice(0,12);
  for(let i=0;i<centers.length;i++){
   if(!groups[i].length)continue;
   const maxDistanceKm=Math.max(...groups[i].map(p=>haversine(p,centers[i])));
   // The search radius includes assigned rentals PLUS neighborhood amenities.
   // Google's 50km request limit is the only radius cap, not a housing filter.
   const amenityRadiusKm=kind==='shopping'?8:kind==='healthcare'?6:kind==='parks'?6:5;
   const radiusMeters=Math.min(50000,Math.max(1500,Math.ceil((maxDistanceKm+amenityRadiusKm)*1000)));
   jobs.push({kind,center:{lat:rounded(centers[i].lat),lon:rounded(centers[i].lon)},
     radiusMeters,types});
  }
 }
 return jobs.slice(0,MAX_GOOGLE_SEARCHES);
}
export function normalizeNearbyGooglePlaces(raw:unknown,job:NearbyJob):{pois:GoogleSpatialPoi[];zone:PlaceZone}{
 const list=(raw&&typeof raw==='object'&&Array.isArray((raw as {places?:unknown}).places))?
  (raw as {places:Array<Record<string,unknown>>}).places:[];
 const pois:GoogleSpatialPoi[]=[];
 for(const place of list){
  const location=place.location as {latitude?:number;longitude?:number}|undefined;
  if(!location||!Number.isFinite(location.latitude)||!Number.isFinite(location.longitude))continue;
  const name=place.displayName as {text?:string}|string|undefined;
  const id=typeof place.id==='string'?place.id:'';
  if(!id)continue;
  pois.push({id,kind:job.kind,lat:location.latitude!,lon:location.longitude!,
    name:typeof name==='string'?name:typeof name?.text==='string'?name.text:undefined,
    source:'Google Places'});
 }
 return {pois,zone:{kind:job.kind,center:job.center,radiusKm:job.radiusMeters/1000,
  returned:list.length,limited:list.length>=20}};
}
export function dedupeGooglePoints(points:GoogleSpatialPoi[]):GoogleSpatialPoi[]{
 const seen=new Map<string,GoogleSpatialPoi>();
 for(const p of points){if(valid(p))seen.set(p.kind+':'+p.id,p)}
 return [...seen.values()];
}
