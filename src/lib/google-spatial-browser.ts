/** Browser fallback for restricted server-side Google API keys.
 * Uses the existing Maps JavaScript API browser key; no secret is exposed.
 * Browser calls occur only after a user clicks Find My Mova and only when
 * the server's Google Places search has no successful requests.
 */
import type {Coord} from './types';
import type {RentalCriterion} from './rental-preferences';
import {dedupeGooglePoints,planGoogleSpatialQueries,type GoogleSpatialResult,
 type GoogleSpatialPoi,type PlaceZone} from './google-spatial';
type LatLng={lat:number|(()=>number);lng:number|(()=>number)};
type PlaceItem={id?:string;location?:LatLng;displayName?:string};
type PlacesLibrary={Place:{searchNearby:(req:{
 fields:string[];includedTypes:string[];rankPreference:string;
 locationRestriction:{center:{lat:number;lng:number};radius:number};
 maxResultCount:number})=>Promise<{places:PlaceItem[]}>};
 SearchNearbyRankPreference?:{DISTANCE:string}};
export async function findGoogleSpatialInBrowser(rentals:Coord[],kinds:RentalCriterion[]):Promise<GoogleSpatialResult>{
 const jobs=planGoogleSpatialQueries(rentals,kinds);
 const base={source:'Google Places (New)' as const,centers:new Set(jobs.map(j=>j.center.lat+','+j.center.lon)).size,
  categories:[...new Set(jobs.map(j=>j.kind))]};
 if(!jobs.length)return {...base,status:'not_needed',pois:[],coverage:[],requested:0,succeeded:0,
  failed:0,notice:'No amenity priorities selected.'};
 if(typeof window==='undefined')throw new Error('Google Places browser lookup requires a browser');
 const w=window as unknown as {google?:{maps?:{importLibrary?:(name:string)=>Promise<unknown>}};__movaGooglePromise?:Promise<void>};
 if(w.__movaGooglePromise)await w.__movaGooglePromise;
 if(!w.google?.maps?.importLibrary)throw Error('Google Maps browser key has no Places library. Enable Places API (New).');
 const lib=await w.google.maps.importLibrary('places') as PlacesLibrary;
 if(!lib?.Place?.searchNearby)throw Error('Google Places (New) not enabled for this browser key.');
 const outcomes:Array<{ok:boolean;pois:GoogleSpatialPoi[];zone?:PlaceZone;error?:string}>=[];
 // No more than four browser requests at a time; all returned points remain session-only.
 for(let i=0;i<jobs.length;i+=4){
  const chunk=await Promise.all(jobs.slice(i,i+4).map(async job=>{
   try{
    const data=await lib.Place.searchNearby({
     fields:['id','location','displayName'],includedTypes:job.types,
     rankPreference:lib.SearchNearbyRankPreference?.DISTANCE||'DISTANCE',maxResultCount:20,
     locationRestriction:{center:{lat:job.center.lat,lng:job.center.lon},radius:job.radiusMeters}
    });
    const pois:GoogleSpatialPoi[]=(data.places||[]).flatMap((p,i)=>{
     if(!p.id||!p.location)return [];
     const lat=typeof p.location.lat==='function'?p.location.lat():p.location.lat;
     const lon=typeof p.location.lng==='function'?p.location.lng():p.location.lng;
     if(!Number.isFinite(lat)||!Number.isFinite(lon))return [];
     return [{id:p.id,kind:job.kind,lat,lon,name:p.displayName||undefined,
       source:'Google Places' as const}];
    });
    return {ok:true,pois,zone:{kind:job.kind,center:job.center,
     radiusKm:job.radiusMeters/1000,returned:(data.places||[]).length,
     limited:(data.places||[]).length>=20}};
   }catch(e){return {ok:false,pois:[],error:e instanceof Error?e.message:'Google Places browser request failed'}}
  }));
  outcomes.push(...chunk);
 }
 const success=outcomes.filter(x=>x.ok),failed=outcomes.filter(x=>!x.ok);
 const pois=dedupeGooglePoints(success.flatMap(x=>x.pois)),coverage=success.flatMap(x=>x.zone?[x.zone]:[]);
 const status=success.length===jobs.length?'live':success.length?'partial':'unavailable';
 return {...base,status,pois,coverage,requested:jobs.length,succeeded:success.length,
  failed:failed.length,notice:success.length?
   'Google Maps browser Places returned '+pois.length+' mapped locations. Coverage is sampled per rental neighborhood.':
   'Google Places browser calls failed: '+[...new Set(failed.map(f=>f.error))].slice(0,2).join(' · ')};
}
