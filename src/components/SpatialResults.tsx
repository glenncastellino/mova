'use client';
import {useState} from 'react';
import {MapPin,ChevronDown,ChevronUp,ExternalLink,House,Navigation} from 'lucide-react';
import type {SpatialRental,SpatialBuilding,SpatialBreakdown} from '@/lib/spatial-accessibility';
import {SPATIAL_CATEGORIES} from '@/lib/spatial-accessibility';
import {currency} from '@/lib/planning';
import {bedroomLabel} from '@/lib/bedrooms';
import type {RentalCriterion} from '@/lib/rental-preferences';

const colorFor=(key:RentalCriterion)=>key==='commute'?'#1f7b68':SPATIAL_CATEGORIES[key].color;
const percent=(n:number)=>Math.round(n*100);
function safeListingLink(value?:string){
 try{const u=new URL(value||'');return u.protocol==='https:'&&['zillow.com','www.zillow.com'].includes(u.hostname)?u.toString():null}
 catch{return null}
}
function Scorecard({score,hasPrice}:{score:SpatialBreakdown;hasPrice:boolean}){
 return <div className="spatial-breakdown" aria-label="Detailed recommendation evidence">
  <div className="spatial-breakdown-head">
   <div><strong>How this home compares</strong><small>{score.description}</small></div>
   <span>{percent(score.confidence)}% of priorities supported</span>
  </div>
  {score.metrics.map(metric=><div className="spatial-metric" key={metric.key}>
   <div className="spatial-metric-name">
    <span className="spatial-color-dot" style={{background:colorFor(metric.key)}}/>
    <span>{metric.label}</span><small>Priority {6-metric.importance}/5</small>
   </div>
   <div className="spatial-metric-track" aria-hidden="true">
    {metric.score!==null&&<div style={{width:metric.score+'%',background:colorFor(metric.key)}}/>}
   </div>
   <strong>{metric.score===null?'Not verified':metric.score+'/100'}</strong>
   <small className="spatial-metric-explain">{metric.score===null?metric.reason:
    metric.key==='commute'?'Work is '+metric.nearestKm+' km away in a straight line':
    (metric.count??0)+' mapped nearby · nearest observed '+(metric.nearestKm??'—')+' km'}</small>
  </div>)}
  <div className="spatial-score-foot">
   {hasPrice?<span>Rent fit: <strong>{score.priceScore===null?'Not available':score.priceScore+'/100'}</strong></span>:
    <span>Rent is not published for this listing.</span>}
   <span>Source: Zillow rentals + Google Places for supported categories.</span>
   <span>Nearby-place scores use straight-line accessibility, not real travel times.</span>
  </div>
 </div>;
}
function ScoreBadge({score,variant='home'}:{score:SpatialBreakdown;variant?:'home'|'area'}){
 const scored=score.overall!==null;
 return <div className={'spatial-rental-grade'+(!scored?' spatial-grade-pending':'')}>
  <strong>{scored?score.overall:'—'}{scored&&<small>/100</small>}</strong>
  <span>{scored?(variant==='area'?'Area access':score.status==='price_only'?'Rent comparison':'Mova Match'):'Not scored'}</span>
 </div>;
}
export function SpatialRentalCards({rentals,selectedId,onSelect,remote}:{rentals:SpatialRental[];
 selectedId:string;onSelect:(id:string)=>void;remote:boolean}){
 const [expanded,setExpanded]=useState<string>('');
 if(!rentals.length)return null;
 return <div className="spatial-rental-grid" aria-label="Rentals ranked by personalized geographic accessibility">
  {rentals.map((r,i)=>{
   const open=expanded===r.id,score=r.spatial,listing=safeListingLink(r.url);
   const topMetrics=score.metrics.filter(m=>m.score!==null&&m.key!=='commute').slice(0,2);
   return <article className={'spatial-rental-card'+(selectedId===r.id?' is-selected':'')} key={r.id}>
    <button type="button" className="spatial-rental-primary" onClick={()=>onSelect(r.id)}
     aria-label={'Select '+r.address+' to view on the map'}>
     <div className="spatial-rental-top">
      <span className="spatial-rank">{i===0&&score.overall!==null?(score.status==='supported'?'Top scored':'Provisional leader'):'Home '+(i+1)}</span>
      <span className="spatial-rental-reliability">
       {score.overall===null?'Not enough place data':
        score.status==='price_only'?'Rent comparison only':score.confidence<.8?'Partial location data':'Places checked'}
      </span>
     </div>
     <div className="spatial-rental-main">
      <div className="spatial-rental-photo" aria-hidden="true"><House size={25}/></div>
      <div className="spatial-rental-copy">
       <h3>{r.address}</h3>
       <p>{bedroomLabel(r.bedrooms)}{r.bathrooms==null?'':' · '+r.bathrooms+' bath'}{r.sqft?' · '+r.sqft.toLocaleString()+' sqft':''}</p>
       <strong>{currency(r.price)} <small>/mo</small></strong>
       {!remote&&score.nearestWorkKm!==null&&<small><Navigation size={12} aria-hidden="true"/> {score.nearestWorkKm} km to work</small>}
      </div>
      <ScoreBadge score={score}/>
     </div>
     {topMetrics.length>0&&<div className="spatial-rental-tags">
      {topMetrics.map(m=><span key={m.key}><i style={{background:colorFor(m.key)}}/>{m.label} {m.score}</span>)}
     </div>}
    </button>
    <div className="spatial-rental-bottom">
     <button type="button" onClick={()=>setExpanded(open?'':r.id)} aria-expanded={open}
      aria-controls={'spatial-explain-'+r.id.replace(/[^A-Za-z0-9_-]/g,'-')}>
      {open?'Hide details':'Why this home?'} {open?<ChevronUp size={15}/>:<ChevronDown size={15}/>}
     </button>
     {listing&&<a href={listing} target="_blank" rel="noopener noreferrer">Zillow <ExternalLink size={13}/></a>}
    </div>
    {open&&<div id={'spatial-explain-'+r.id.replace(/[^A-Za-z0-9_-]/g,'-')}>
     <Scorecard score={score} hasPrice={true}/>
    </div>}
   </article>;
  })}
 </div>;
}
export function SpatialBuildingCards({buildings}:{buildings:SpatialBuilding[]}){
 const [expanded,setExpanded]=useState<string>('');
 if(!buildings.length)return null;
 return <details className="spatial-building-section">
  <summary><span>More rental leads <strong>{buildings.length}</strong></span>
   <small>Rent or availability not confirmed; check each property.</small>
  </summary>
  <div className="spatial-building-list">
   {buildings.slice(0,30).map(b=>{const open=expanded===b.id;return <article className="spatial-building-card" key={b.id}>
    <div className="spatial-building-top">
     <div><strong>{b.name}</strong><small>{b.address} · {b.bedRange}</small>
      <small>Neighborhood access only. Price and unit availability need verification.</small>
      {safeListingLink(b.url)&&<a className="mova-building-zillow" href={safeListingLink(b.url)!}
       target="_blank" rel="noopener noreferrer">View Zillow details <ExternalLink size={12}/></a>}
     </div>
     <ScoreBadge score={b.spatial} variant="area"/>
    </div>
    <button type="button" onClick={()=>setExpanded(open?'':b.id)}>
     {open?'Hide details':'Why this area?'} {open?<ChevronUp size={15}/>:<ChevronDown size={15}/>}
    </button>
    {open&&<Scorecard score={b.spatial} hasPrice={false}/>}
   </article>})}
  </div>
 </details>;
}
export const SpatialMetricLegend=({kinds=[]}:{kinds?:RentalCriterion[]})=>{
 const choices=Object.entries(SPATIAL_CATEGORIES).filter(([kind])=>kinds.includes(kind as RentalCriterion));
 return <div className="spatial-map-legend">
  {choices.map(([kind,v])=><span key={kind}><i style={{background:v.color}}/>{v.label}</span>)}
  <small>Colored pins show sampled Google Places locations</small>
 </div>;
};
