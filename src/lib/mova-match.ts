import type {Coord, Rental} from './types';
import {haversine} from './planning';
import type {RankedPreference, RentTier, RentalCriterion} from './rental-preferences';
import type {WorkMode} from './work';

/** Transient Google Places (New) data is used for user-session area fit only. No ML training or persistent POI storage. */
export type MatchPoi={id:string;kind:Exclude<RentalCriterion,'commute'>;lat:number;lon:number;name?:string};
export type MatchMethod='weighted'|'nearest_neighbors';
export type MatchFeature={
  key:RentalCriterion;score:number|null;nearestKm:number|null;count:number|null;
  evidence:'google-places'|'straight-line-proxy'|'remote-not-applicable'|'missing-coverage';
};
export type MatchedRental=Rental&{
  dist:number;matchScore:number|null;priceScore:number;featureCoverage:number;
  features:MatchFeature[];why:string[];matchMethod:MatchMethod;matchCaveat:string;
};
export type MatchOptions={
  city:Coord;office?:Coord;poiCenter?:Coord;workMode:WorkMode;rentTier:RentTier;
  preferences:RankedPreference[];housingLow:number;housingHigh:number;
  minimumBedrooms:number;pois:MatchPoi[];coverageRadiusKm:number;
  placeDataAvailable:boolean;method:MatchMethod;
};
export const MATCH_LIMIT_KM=60;
const NEARBY:Record<Exclude<RentalCriterion,'commute'>,[number,number]>={
  shopping:[6,3],transit:[2.5,4],grocery:[2.8,3],healthcare:[5,4],food:[3.5,7],
  nightlife:[4,5],parks:[3.5,3],schools:[4,3],
  fitness:[3,4],community:[4,3],pet_services:[5,3]
};
const clamp=(v:number)=>Math.max(0,Math.min(100,v));
const validCoord=(p:Coord)=>Number.isFinite(p.lat)&&Number.isFinite(p.lon)&&Math.abs(p.lat)<=90&&Math.abs(p.lon)<=180;
const pct=(list:number[],value:number)=>{
  const less=list.filter(p=>p<value).length;
  const equal=list.filter(p=>p===value).length;
  return list.length?(less+equal/2)/list.length:.5;
};
/**
 * Scores source-backed unit rents, not RealtyAPI building-level rent ranges.
 * Unavailable POI coverage is omitted and disclosed, never scored as zero.
 * Nearest-neighbor mode is an unsupervised ideal-point distance, not trained LightGBM.
 */
export function rankMovaHomes(rentals:Rental[], opts:MatchOptions):MatchedRental[]{
  if(!validCoord(opts.city))return [];
  const eligible=rentals.filter(r=>r&&validCoord(r)&&Number.isFinite(r.price)&&r.price>0&&r.price<100000
    &&(r.bedrooms===null||r.bedrooms>=opts.minimumBedrooms)
    &&haversine(r,opts.city)<=60);
  const prices=eligible.map(r=>r.price);
  return eligible.map(r=>{
    const placeEligible=opts.placeDataAvailable&&haversine(r,opts.poiCenter||opts.city)<=opts.coverageRadiusKm;
    const features:MatchFeature[]=[];
    let lifestyle=0, weightTotal=0, coverage=0, requested=0;
    const why:string[]=[];
    for(const pref of opts.preferences.slice(0,5)){
      requested++;
      let score:number|null=null, nearestKm:number|null=null, count:number|null=null;
      let evidence:MatchFeature['evidence']='missing-coverage';
      if(pref.key==='commute'){
        if(opts.workMode==='remote'){evidence='remote-not-applicable';}
        else if(opts.office&&validCoord(opts.office)){
          // Only a proxy. Measured travel time must use the existing /api/routes on selection.
          nearestKm=haversine(r,opts.office);
          score=clamp(100*(1-nearestKm/30));
          evidence='straight-line-proxy';
        }
      }else if(placeEligible){
        const [radius,target]=NEARBY[pref.key];
        const distances=opts.pois.filter(p=>p.kind===pref.key&&validCoord(p))
          .map(p=>haversine(r,p));
        if(distances.length){
          nearestKm=Math.min(...distances);
          count=distances.filter(d=>d<=radius).length;
          score=clamp(100*(.65*Math.max(0,1-nearestKm/radius)+.35*Math.min(1,count/target)));
          evidence='google-places';
        }
      }
      const feature:MatchFeature={key:pref.key,score:score===null?null:Math.round(score),
        nearestKm:nearestKm===null?null:Math.round(nearestKm*10)/10,count,evidence};
      features.push(feature);
      if(score!==null){
        lifestyle+=score*pref.importance;weightTotal+=pref.importance;coverage++;
      }
    }
    const target=(opts.housingLow+opts.housingHigh)/2;
    let priceScore:number;
    const percentile=pct(prices,r.price);
    if(opts.rentTier==='budget')priceScore=100*(1-percentile);
    else if(opts.rentTier==='premium'||opts.rentTier==='above_average')priceScore=100*percentile;
    else priceScore=clamp(100*(1-Math.abs(r.price-target)/Math.max(500,target)));
    const l=weightTotal?lifestyle/weightTotal:null;
    let matchScore:number|null=null;
    if(opts.method==='weighted'){
      matchScore=l===null?(requested?null:priceScore):.7*l+.3*priceScore;
    }else{
      // Distance to the desired feature vector; no supervised training labels needed.
      const factor=features.filter(f=>f.score!==null).reduce((sum,f)=>{
        const importance=opts.preferences.find(p=>p.key===f.key)?.importance||1;
        return sum+importance*Math.pow((100-(f.score||0))/100,2);
      },0);
      const w=features.filter(f=>f.score!==null).reduce((sum,f)=>
        sum+(opts.preferences.find(p=>p.key===f.key)?.importance||1),0);
      matchScore=w||!requested?100*Math.max(0,1-Math.sqrt((factor+.3*Math.pow((100-priceScore)/100,2))/(w+.3))):null;
    }
    // Do not display a confident overall score when most requested signals are unknown.
    if(requested&&coverage/requested<.6)matchScore=null;
    if(r.price>opts.housingHigh)why.push('Above salary-based rent guidance');
    if(r.bedrooms===null)why.push('Bedroom count not provided');
    if(!r.availableDate)why.push('Move-in date not supplied');
    const strongest=[...features].filter(f=>f.score!==null).sort((a,b)=>(b.score||0)-(a.score||0));
    for(const f of strongest.slice(0,2)){
      if(f.key==='commute')why.push('Workplace proximity is straight-line, not travel time');
      else why.push(f.key.replace('_',' ')+' access: '+(f.nearestKm??'?')+' km to nearest mapped place');
    }
    if(coverage<requested)why.push('Some selected locations have missing coverage');
    return {...r,dist:haversine(r,opts.office&&opts.workMode!=='remote'?opts.office:opts.city),
      matchScore:matchScore===null?null:Math.round(clamp(matchScore)),
      priceScore:Math.round(priceScore),featureCoverage:requested?coverage/requested:1,
      features,why,matchMethod:opts.method,
      matchCaveat:'Google Places signals are incomplete and straight-line. RealtyAPI rents and unit availability must be confirmed.'};
  }).sort((a,b)=>{
    if(a.matchScore===null)return b.matchScore===null?a.price-b.price:1;
    if(b.matchScore===null)return -1;
    return b.matchScore-a.matchScore||b.featureCoverage-a.featureCoverage||a.price-b.price;
  }).slice(0,60);
}
