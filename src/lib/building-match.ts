import type {Coord} from './types';
import {haversine} from './planning';
import type {RankedPreference,RentTier,RentalCriterion} from './rental-preferences';
import type {MatchPoi,MatchMethod} from './mova-match';
import type {RealtyBuilding} from './realtyapi';

/** Discovery results, NOT verified unit rental offers. Area match uses transient Google Places signals. */
export type BuildingMatch=RealtyBuilding&{
  distanceKm:number;areaScore:number|null;featureCoverage:number;reasons:string[];
};
type Options={center:Coord;office?:Coord;remote:boolean;preferences:RankedPreference[];
  pois:MatchPoi[];placeDataAvailable:boolean;coverageRadiusKm:number;
  method:MatchMethod;rentTier:RentTier;housingLow:number;housingHigh:number};
const criteria:Record<Exclude<RentalCriterion,'commute'>,[number,number]>={
  shopping:[6,3],transit:[2.5,4],grocery:[2.8,3],healthcare:[5,4],food:[3.5,7],
  nightlife:[4,5],parks:[3.5,3],schools:[4,3],
  fitness:[3,4],community:[4,3],pet_services:[5,3]
};
const clamp=(n:number)=>Math.max(0,Math.min(100,n));
const valid=(p:Coord)=>Number.isFinite(p.lat)&&Number.isFinite(p.lon)&&Math.abs(p.lat)<=90&&Math.abs(p.lon)<=180;
/** Search result examples: "$698 - 3,100", "$1,285 - 2,289"; not exact unit prices. */
export function advertisedRange(value:string):[number,number]|null{
  const nums=[...value.matchAll(/\$?([0-9][0-9,]*(?:\.[0-9]{1,2})?)/g)].map(m=>Number(m[1].replace(/,/g,'')));
  if(!nums.length||nums.length>2||nums.some(x=>!Number.isFinite(x)||x<200||x>100000))return null;
  return [nums[0],nums[1]??nums[0]];
}
export function rankBuildingDiscovery(buildings:RealtyBuilding[],opts:Options):BuildingMatch[]{
  if(!valid(opts.center))return [];
  const preferenceList=opts.preferences.slice(0,5).filter(x=>!(opts.remote&&x.key==='commute'));
  const poisByKind=new Map<string,MatchPoi[]>();
  if(opts.placeDataAvailable)for(const poi of opts.pois){
    if(!valid(poi))continue;
    const existing=poisByKind.get(poi.kind)||[];existing.push(poi);poisByKind.set(poi.kind,existing);
  }
  const findings=buildings.filter(b=>valid(b)).map(b=>{
    const distanceKm=haversine(b,opts.center),reasons:string[]=[];
    const inside=distanceKm<=opts.coverageRadiusKm;
    let weight=0,sum=0,available=0,squared=0;
    for(const pref of preferenceList){
      let score:number|null=null;
      if(pref.key==='commute'){
        if(opts.office&&valid(opts.office)){
          const workKm=haversine(b,opts.office);
          score=clamp(100*(1-workKm/30));
          reasons.push(workKm.toFixed(1)+' km straight-line from workplace, not travel time');
        }
      }else if(opts.placeDataAvailable&&inside){
        const locations=poisByKind.get(pref.key)||[];
        if(locations.length){
          const [radius,target]=criteria[pref.key];
          const ds=locations.map(p=>haversine(b,p));
          const nearest=Math.min(...ds);
          const nearby=ds.filter(x=>x<=radius).length;
          score=clamp(100*(.65*Math.max(0,1-nearest/radius)+.35*Math.min(1,nearby/target)));
          if(nearby)reasons.push(nearby+' mapped '+pref.key.replace('_',' ')+' places within '+radius+' km');
        }
      }
      if(score!==null){sum+=score*pref.importance;weight+=pref.importance;
        squared+=pref.importance*Math.pow((100-score)/100,2);available++}
    }
    // Confidence gate: no invented score when most desired location categories are unavailable.
    const coverage=preferenceList.length?available/preferenceList.length:0;
    const areaScore=coverage>=.6&&weight>0
      ?Math.round(opts.method==='weighted'?sum/weight:100*(1-Math.sqrt(squared/weight))):null;
    if(areaScore===null)reasons.push('Not enough mapped evidence for an area score');
    return {...b,distanceKm:Math.round(distanceKm*10)/10,areaScore,
      featureCoverage:coverage,reasons:reasons.slice(0,3)};
  });
  const priceValue=(b:RealtyBuilding)=>{
    const range=advertisedRange(b.rentRange);
    if(!range)return Infinity;
    if(opts.rentTier==='budget')return range[0];
    if(opts.rentTier==='premium'||opts.rentTier==='above_average')return -range[1];
    const target=(opts.housingLow+opts.housingHigh)/2;
    return target>=range[0]&&target<=range[1]?0:Math.min(Math.abs(target-range[0]),Math.abs(target-range[1]));
  };
  return findings.sort((a,b)=>{
    if(a.areaScore!==null&&b.areaScore!==null&&a.areaScore!==b.areaScore)return b.areaScore-a.areaScore;
    if(a.areaScore!==null&&b.areaScore===null)return -1;
    if(b.areaScore!==null&&a.areaScore===null)return 1;
    const pa=priceValue(a),pb=priceValue(b);
    if(pa!==pb)return pa-pb;
    return a.distanceKm-b.distanceKm;
  });
}
