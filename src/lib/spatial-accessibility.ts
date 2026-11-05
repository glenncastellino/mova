import {haversine} from './planning';
import type {Coord,Rental} from './types';
import type {RealtyBuilding} from './realtyapi';
import type {RankedPreference,RentalCriterion,RentTier} from './rental-preferences';
import type {MatchPoi} from './mova-match';
import type {PlaceZone} from './google-spatial';

/** Spatial Match v1. Actual map coordinates + observed places, NOT trained ML. */
export type SpatialPoi=MatchPoi&{name?:string;source?:'Google Places'|'OpenStreetMap'};
export type SpatialMetric={
  key:RentalCriterion;label:string;importance:number;
  score:number|null;nearestKm:number|null;count:number|null;
  source:string;reason:string;
};
export type SpatialBreakdown={
  overall:number|null;confidence:number;status:'supported'|'partial'|'price_only';
  priceScore:number|null;metrics:SpatialMetric[];sources:string[];
  nearestWorkKm:number|null;description:string;
};
export type SpatialRental=Rental&{dist:number;matchScore:number|null;featureCoverage:number;
  priceScore:number;why:string[];spatial:SpatialBreakdown};
export type SpatialBuilding=RealtyBuilding&{dist:number;spatial:SpatialBreakdown};
export type SpatialOptions={
  city:Coord;office?:Coord;remote:boolean;rentTier:RentTier;
  preferences:RankedPreference[];minimumBedrooms:number;housingLow:number;housingHigh:number;
  pois:SpatialPoi[];queriedKinds:RentalCriterion[];poiCenter:Coord;
  coverageRadiusKm:number;googleCoverage?:PlaceZone[];
};
/** Merge Google and OSM observations by category and approximate 45m cell.
 * Prevent duplicate POIs from inflating gravity accessibility when two sources overlap.
 */
export function dedupeSpatialPois(points:SpatialPoi[]):SpatialPoi[]{
 const seen=new Map<string,SpatialPoi>();
 for(const p of points){
  if(!valid(p)||!p.kind)continue;
  const key=p.kind+':'+Math.round(p.lat*2000)+':'+Math.round(p.lon*2000);
  const old=seen.get(key);
  if(!old||p.source==='Google Places'&&old.source!=='Google Places')seen.set(key,p);
 }
 return [...seen.values()].slice(0,3500);
}
export const SPATIAL_CATEGORIES={
  shopping:{label:'Shopping & malls',color:'#e5a43b',radius:6,tau:2.5},
  grocery:{label:'Groceries',color:'#308cdf',radius:2.8,tau:1.35},
  food:{label:'Restaurants & cafés',color:'#f0a139',radius:3.5,tau:1.4},
  healthcare:{label:'Healthcare',color:'#d86176',radius:5,tau:2},
  transit:{label:'Public transport',color:'#8a69c2',radius:2.5,tau:1.2},
  nightlife:{label:'Nightlife',color:'#9b58a8',radius:4,tau:1.5},
  parks:{label:'Parks & outdoors',color:'#39a36a',radius:4,tau:1.8},
  schools:{label:'Schools & childcare',color:'#da8c53',radius:4,tau:1.8},
  fitness:{label:'Gyms & fitness',color:'#24a6a6',radius:3,tau:1.35},
  community:{label:'Community',color:'#9d88c0',radius:4,tau:1.8},
  pet_services:{label:'Pet services',color:'#b88154',radius:4,tau:1.8}
} as const;
const valid=(p:Coord)=>Number.isFinite(p.lat)&&Number.isFinite(p.lon)&&Math.abs(p.lat)<=90&&Math.abs(p.lon)<=180;
const clamp=(n:number)=>Math.max(0,Math.min(100,n));
const round=(n:number)=>Math.round(n*10)/10;
const names:Record<RentalCriterion,string>={commute:'Work commute',
  shopping:'Shopping & malls',grocery:'Groceries',food:'Restaurants & cafés',healthcare:'Healthcare',transit:'Public transport',
  nightlife:'Nightlife',parks:'Parks & outdoors',schools:'Schools & childcare',
  fitness:'Gyms & fitness',community:'Community',pet_services:'Pet services'};
type Candidate=Coord&{id:string;price?:number|null;bedrooms?:number|null};
function getPriceScore(price:number|null,options:SpatialOptions,allPrices:number[]):number|null{
  if(price===null||!Number.isFinite(price)||price<=0)return null;
  const affordableHigh=Math.max(500,options.housingHigh);
  if(options.rentTier==='budget')return clamp(100*(1-price/Math.max(affordableHigh*1.5,800)));
  if(options.rentTier==='premium'||options.rentTier==='above_average'){
    const sorted=[...allPrices].sort((a,b)=>a-b);
    return sorted.length?100*(sorted.filter(x=>x<price).length+0.5*sorted.filter(x=>x===price).length)/sorted.length:50;
  }
  const midpoint=(options.housingLow+options.housingHigh)/2;
  return clamp(100-75*Math.abs(price-midpoint)/Math.max(600,midpoint));
}
/** A neighborhood with 3 choices nearby beats a single nearby option, but gains saturate. */
export function decayAccessibility(distancesKm:number[],tauKm:number,_legacyRadiusKm:number):number{
  // No hard distance exclusion: distant places contribute progressively less.
  // Google Places query result limits are reflected in the evidence confidence.
  const potential=distancesKm.filter(d=>Number.isFinite(d)&&d>=0)
    .reduce((sum,d)=>sum+Math.exp(-d/tauKm),0);
  return Math.round(clamp(100*(1-Math.exp(-potential/0.95))));
}
function evaluate(candidate:Candidate,options:SpatialOptions,prices:number[]):SpatialBreakdown{
  const sourceSet=new Set<string>(),queried=new Set(options.queriedKinds);
  const workDistance=!options.remote&&options.office&&valid(options.office)
    ?haversine(candidate,options.office):null;
  const metrics:SpatialMetric[]=[];
  const prefs=options.preferences.slice(0,5).filter(p=>!(options.remote&&p.key==='commute'));
  let scoreSum=0,weightSum=0,known=0;
  // When provided, Google Places per-neighborhood coverage supersedes the old
  // single-circle scoring gate. No apartments are removed for office distance.
  const hasGoogleZones=Array.isArray(options.googleCoverage);
  let limitedKnown=0;
  for(const pref of prefs){
    let score:number|null=null,nearestKm:number|null=null,count:number|null=null;
    let source='Unavailable',reason='Google Places has no verified coverage for this rental yet';
    if(pref.key==='commute'){
      if(workDistance!==null){
        nearestKm=round(workDistance);score=Math.round(100*Math.exp(-workDistance/14));
        source='Straight-line proxy';
        reason='Workplace distance; use Google Routes on the selected rental for measured travel time';
      }else reason='No workplace is set';
    }else{
      const zones=hasGoogleZones?options.googleCoverage!.filter(z=>
        z.kind===pref.key&&haversine(candidate,z.center)<=z.radiusKm+.05):[];
      const legacyCoverage=!hasGoogleZones&&valid(options.poiCenter)&&
        options.coverageRadiusKm>0&&haversine(candidate,options.poiCenter)<=options.coverageRadiusKm;
      const covered=hasGoogleZones?zones.length>0:legacyCoverage&&queried.has(pref.key);
      if(covered){
        const spec=SPATIAL_CATEGORIES[pref.key];
        const near=options.pois.filter(p=>p.kind===pref.key&&valid(p));
        const distances=near.map(p=>haversine(candidate,p));
        const closest=distances.length?Math.min(...distances):null;
        nearestKm=closest===null?null:round(closest);
        count=distances.filter(d=>d<=spec.radius).length;
        const limited=zones.some(z=>z.limited);
        source=hasGoogleZones?'Google Places (New)':'Mapped geographic source';
        if(hasGoogleZones&&zones.every(z=>z.limited)&&!count){
          // Search hit the 20-place API cap. Absence of nearby places CANNOT
          // be inferred from an incomplete sample of the city's POIs.
          reason='Google returned 20 places per search area but not enough nearby evidence; cannot score absence';
        }else{
          score=decayAccessibility(distances,spec.tau,spec.radius*1.7);
          reason=count+' Google mapped '+names[pref.key].toLowerCase()+
            ' locations within '+spec.radius+' km'+(limited?' (20-result sample)':'');
          sourceSet.add(source);
          if(limited)limitedKnown++;
        }
      }else if(hasGoogleZones){
        reason='No successful Google Places query covers this rental for '+names[pref.key].toLowerCase();
      }else reason='The selected place category has no successful lookup';
    }
    if(score!==null){known++;scoreSum+=score*pref.importance;weightSum+=pref.importance}
    metrics.push({key:pref.key,label:names[pref.key],importance:pref.importance,
      score,nearestKm,count,source,reason});
  }
  const price=typeof candidate.price==='number'?candidate.price:null;
  const priceScore=getPriceScore(price,options,prices);
  if(priceScore!==null)sourceSet.add('Zillow via RealtyAPI');
  const coverage=prefs.length?known/prefs.length:1;
  const categoryScore=weightSum?scoreSum/weightSum:null;
  const overall=categoryScore!==null
    ?priceScore!==null?0.8*categoryScore+0.2*priceScore:categoryScore
    :prefs.length?null:priceScore;
  const confidence=prefs.length?coverage*(1-(limitedKnown/Math.max(known,1))*0.12):1;
  const status=categoryScore===null?'price_only':coverage>=.8?'supported':'partial';
  return {overall:overall===null?null:Math.round(clamp(overall)),confidence:round(confidence),
    status,priceScore:priceScore===null?null:Math.round(priceScore),metrics,
    sources:[...sourceSet],nearestWorkKm:workDistance===null?null:round(workDistance),
    description:categoryScore===null
      ?'Only pricing or location is available; lifestyle suitability is not established'
      :status==='partial'?'Provisional: some preferences have missing geographic coverage'
      :'Based on mapped places and straight-line distances; not measured travel time'};
}
export function rankSpatialRentals(rentals:Rental[],options:SpatialOptions):SpatialRental[]{
  if(!valid(options.city))return [];
  const eligible=rentals.filter(r=>valid(r)&&Number.isFinite(r.price)&&r.price>0&&
    (r.bedrooms===null||r.bedrooms>=options.minimumBedrooms));
  const prices=eligible.map(r=>r.price);
  return eligible.map(r=>{
    const spatial=evaluate(r,options,prices);
    const dist=haversine(r,options.remote?options.city:options.office||options.city);
    return {...r,dist,matchScore:spatial.overall,priceScore:spatial.priceScore??0,
      featureCoverage:spatial.confidence,why:spatial.metrics.filter(m=>m.score!==null)
        .sort((a,b)=>(b.score||0)-(a.score||0)).slice(0,2).map(x=>x.label+': '+x.score+'/100'),
      spatial};
  }).sort((a,b)=>(b.spatial.overall??-1)-(a.spatial.overall??-1)||
    b.spatial.confidence-a.spatial.confidence||
    (b.spatial.priceScore??-1)-(a.spatial.priceScore??-1)||a.price-b.price).slice(0,60);
}
export function rankSpatialBuildings(buildings:RealtyBuilding[],options:SpatialOptions):SpatialBuilding[]{
  const prices:number[]=[];
  return buildings.filter(b=>valid(b)).map(b=>{
    const spatial=evaluate({...b,price:null},options,prices);
    return {...b,dist:haversine(b,options.office||options.city),spatial};
  }).sort((a,b)=>(b.spatial.overall??-1)-(a.spatial.overall??-1)||
    b.spatial.confidence-a.spatial.confidence||a.dist-b.dist);
}
