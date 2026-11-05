/** Transient, opt-in Google Places (New) discovery using MOVA's existing browser map key.
 *  Only the user-clicked search runs. Results are never persisted or used to train models.
 *  Google's Terms restrict retaining Places content; these are current-session signals only.
 */
import type {Coord} from './types';
import type {SpatialPoi} from './spatial-accessibility';
import type {RentalCriterion} from './rental-preferences';
import {getGooglePlaceTypes} from './places-taxonomy';

type LatLng={lat:number|(()=>number);lng:number|(()=>number)};
type NearbyPlace={id?:string;location?:LatLng};
type PlacesModule={Place:{searchNearby:(request:{
  fields:string[];locationRestriction:{center:{lat:number;lng:number};radius:number};
  includedPrimaryTypes:string[];rankPreference:string;maxResultCount:number
})=>Promise<{places:NearbyPlace[]}>};
 SearchNearbyRankPreference?:{DISTANCE:string}
};
export type MatchPlacesResponse={
  status:'live'|'partial'|'unavailable'|'not_needed';
  source:'Google Places (New)';pois:SpatialPoi[];successfulKinds:SpatialPoi['kind'][];interiorRadiusKm:number;
  notice:string;requestedCategories:number;completedCategories:number;
};

function position(location?:LatLng):{lat:number;lon:number}|null{
  if(!location)return null;
  const lat=typeof location.lat==='function'?location.lat():location.lat;
  const lon=typeof location.lng==='function'?location.lng():location.lng;
  return Number.isFinite(lat)&&Number.isFinite(lon)&&Math.abs(lat)<=90&&Math.abs(lon)<=180?{lat,lon}:null;
}
export function eligibleGoogleMatchKinds(keys:readonly RentalCriterion[]):SpatialPoi['kind'][]{
  return [...new Set(keys.filter((key):key is SpatialPoi['kind']=>key!=='commute'&&
    Boolean(getGooglePlaceTypes(key))))].slice(0,5);
}
export async function findGoogleMatchPlaces(center:Coord,keys:readonly RentalCriterion[]):Promise<MatchPlacesResponse>{
  const kinds=eligibleGoogleMatchKinds(keys);
  const base={source:'Google Places (New)' as const,interiorRadiusKm:5,
    requestedCategories:kinds.length};
  if(!kinds.length)return {...base,status:'not_needed',pois:[],successfulKinds:[],completedCategories:0,
    notice:'No selected amenity priorities require a Places lookup.'};
  if(typeof window==='undefined')throw new Error('Google Places is available in the browser only');
  const w=window as unknown as {google?:{maps?:{importLibrary?:(name:string)=>Promise<unknown>}};__movaGooglePromise?:Promise<void>};
  // The visible Google map loads the same Maps JS library and key.
  if(w.__movaGooglePromise)await w.__movaGooglePromise;
  if(!w.google?.maps?.importLibrary)throw new Error('Maps JavaScript Places library was not loaded. Check the map browser key.');
  const lib=await w.google.maps.importLibrary('places') as PlacesModule;
  if(!lib?.Place?.searchNearby)throw new Error('Google Places (New) is not enabled for the map key.');
  // Maximum five Google Places searches for one deliberate click, not one search per apartment.
  // Nearby Search returns at most 20 results per category, so scores may be incomplete.
  const results=await Promise.allSettled(kinds.map(async kind=>{
    const types=getGooglePlaceTypes(kind);
    if(!types?.length)return [] as SpatialPoi[];
    const {places}=await lib.Place.searchNearby({
      fields:['id','location'],
      locationRestriction:{center:{lat:center.lat,lng:center.lon},radius:8000},
      includedPrimaryTypes:[...types].slice(0,12),
      rankPreference:lib.SearchNearbyRankPreference?.DISTANCE||'DISTANCE',
      maxResultCount:20
    });
    return (places||[]).flatMap((p,i)=>{
      const pos=position(p.location);
      return pos?[{id:p.id||kind+':'+i,kind,...pos,source:'Google Places' as const}]:[];
    });
  }));
  const successful=results.filter((r):r is PromiseFulfilledResult<SpatialPoi[]>=>r.status==='fulfilled');
  const successfulKinds=kinds.filter((_,i)=>results[i].status==='fulfilled');
  const pois=successful.flatMap(r=>r.value);
  const status=successful.length===kinds.length?'live':successful.length?'partial':'unavailable';
  return {...base,status,pois,successfulKinds,completedCategories:successful.length,
    notice:status==='live'
      ?'Google Places data is capped at 20 nearest results per selected category. Area match is approximate, not exhaustive.'
      :successful.length
        ?'Some Google Places categories failed. Their suitability scores remain unknown.'
        :'Google Places did not respond. Check Places API (New) activation and browser key restrictions.'};
}
