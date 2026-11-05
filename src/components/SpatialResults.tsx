'use client';
import {useState} from 'react';
import {MapPin,ChevronDown,ChevronUp,ChevronLeft,ChevronRight,ExternalLink,House,Navigation,ImageOff} from 'lucide-react';
import type {SpatialRental,SpatialBuilding,SpatialBreakdown} from '@/lib/spatial-accessibility';
import {SPATIAL_CATEGORIES} from '@/lib/spatial-accessibility';
import {currency} from '@/lib/planning';
import {bedroomLabel} from '@/lib/bedrooms';
import type {RentalCriterion} from '@/lib/rental-preferences';

const colorFor=(key:RentalCriterion)=>key==='commute'?'#1f7b68':SPATIAL_CATEGORIES[key].color;
const percent=(n:number)=>Math.round(n*100);
const providerOf=(value?:string)=>value==='Apartments.com'?'Apartments.com':'Zillow';
function safeListingLink(value?:string){
 try{const u=new URL(value||'');return u.protocol==='https:'&&
  (u.hostname==='zillow.com'||u.hostname.endsWith('.zillow.com')||
   u.hostname==='apartments.com'||u.hostname.endsWith('.apartments.com'))?u.toString():null}
 catch{return null}
}
function PhotoGallery({photos,name,provider}:{photos?:string[];name:string;provider:string}){
 const [index,setIndex]=useState(0),[error,setError]=useState(false);
 const clean=(photos||[]).filter(p=>{try{return new URL(p).protocol==='https:'}catch{return false}}).slice(0,10);
 const current=Math.min(index,Math.max(clean.length-1,0));
 const go=(step:number)=>{setIndex((current+step+clean.length)%clean.length);setError(false)};
 return <div className="mova-rental-gallery">
  {clean.length>0&&!error?
   <img src={clean[current]} alt={'Property photograph of '+name} loading="lazy"
    onError={()=>{if(current<clean.length-1)setIndex(current+1);else setError(true)}} />:
   <div className="mova-rental-no-photo"><ImageOff size={24}/><span>Photo not provided</span></div>}
  <span className="mova-photo-credit">{provider} listing</span>
  {clean.length>1&&!error&&<>
   <button type="button" className="mova-photo-arrow prev" onClick={()=>go(-1)}
    aria-label={'Previous photo of '+name}><ChevronLeft size={18}/></button>
   <button type="button" className="mova-photo-arrow next" onClick={()=>go(1)}
    aria-label={'Next photo of '+name}><ChevronRight size={18}/></button>
   <span className="mova-photo-count">{current+1} / {clean.length}</span>
  </>}
 </div>;
}
function Scorecard({score,hasPrice}:{score:SpatialBreakdown;hasPrice:boolean}){
 return <div className="spatial-breakdown" aria-label="Detailed recommendation evidence">
  <div className="spatial-breakdown-head">
   <div><strong>Why it ranks here</strong><small>{score.description}</small></div>
   <span>{percent(score.confidence)}% weighted evidence coverage</span>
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
    metric.key==='commute'?metric.source==='Google Routes'?'About '+metric.minutes+' min driving (Google Routes estimate)':
    'Work is '+metric.nearestKm+' km straight-line away; driving time is unverified':
    (metric.count??0)+' observed places in reach · nearest sampled '+(metric.nearestKm??'—')+' km'}</small>
  </div>)}
  <div className="spatial-score-foot">
   {hasPrice?<span>Affordability fit: <strong>{score.priceScore===null?'Not available':score.priceScore+'/100'}</strong></span>:
    <span>Unit price unavailable. Do not treat building starting rents as unit quotes.</span>}
   <span>Scores are transparent, uncalibrated decision aids—not predictions of satisfaction or quality.</span>
   <span>Nearby distances are straight-line; Google results can be incomplete. Measured driving routes: Powered by Google, ©2026 Google.</span>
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
 const [expanded,setExpanded]=useState('');
 if(!rentals.length)return null;
 return <div className="spatial-rental-grid" aria-label="Rentals ranked by user-defined affordability and nearby location priorities">
  {rentals.map((r,i)=>{
   const open=expanded===r.id,score=r.spatial,listing=safeListingLink(r.url);
   const provider=providerOf(r.providerName),name=r.propertyName||r.address;
   const topMetrics=score.metrics.filter(m=>m.score!==null&&m.key!=='commute')
    .sort((a,b)=>b.importance-a.importance).slice(0,2);
   return <article className={'spatial-rental-card'+(selectedId===r.id?' is-selected':'')} key={r.id}>
    <PhotoGallery photos={r.photos} name={name} provider={provider}/>
    <button type="button" className="spatial-rental-primary" onClick={()=>onSelect(r.id)}
     aria-label={'Select '+name+' at '+r.address+' to view on the map'}>
     <div className="spatial-rental-top">
      <span className="spatial-rank">{i===0&&score.overall!==null?'Top match in results':'Match '+(i+1)}</span>
      <span className="spatial-rental-reliability">
       {score.overall===null?'Insufficient evidence':score.status==='price_only'?'Price only':
        score.confidence<.8?'Partial place coverage':'Places checked'}
      </span>
     </div>
     <div className="spatial-rental-main">
      <div className="spatial-rental-copy">
       <h3>{name}</h3>
       {name!==r.address&&<p className="mova-card-address"><MapPin size={12}/> {r.address}</p>}
       <strong>{currency(r.price)} <small>/month</small></strong>
       <p className="mova-rent-disclosure">
        {r.rentDisclosure==='total'?'Provider-disclosed total monthly price':'Advertised rent · other fees may apply'}
       </p>
       <div className="mova-unit-pills">
        <span>{bedroomLabel(r.bedrooms)}</span>
        {r.bathrooms!==null&&<span>{r.bathrooms} bath</span>}
        {r.sqft!==null&&r.sqft>0&&<span>{r.sqft.toLocaleString()} sqft</span>}
        {r.unitLabel&&<span>Unit {r.unitLabel}</span>}
       </div>
       {r.amenities&&r.amenities.length>0&&<p className="mova-card-amenities">{r.amenities.slice(0,3).join(' · ')}</p>}
       {!remote&&score.nearestWorkKm!==null&&<small><Navigation size={12} aria-hidden="true"/> {score.nearestWorkKm} km straight-line to work</small>}
       {r.availableDate&&<small>Listed available: {r.availableDate}</small>}
      </div>
      <ScoreBadge score={score}/>
     </div>
     {topMetrics.length>0&&<div className="spatial-rental-tags">
      {topMetrics.map(m=><span key={m.key}><i style={{background:colorFor(m.key)}}/>{m.label} {m.score}/100</span>)}
     </div>}
    </button>
    <div className="spatial-rental-bottom">
     <button type="button" onClick={()=>setExpanded(open?'':r.id)} aria-expanded={open}
      aria-controls={'spatial-explain-'+r.id.replace(/[^A-Za-z0-9_-]/g,'-')}>
      {open?'Hide details':'Why this home?'} {open?<ChevronUp size={15}/>:<ChevronDown size={15}/>}
     </button>
     {listing&&<a href={listing} target="_blank" rel="noopener noreferrer">
      View on {provider} <ExternalLink size={13}/></a>}
    </div>
    {open&&<div id={'spatial-explain-'+r.id.replace(/[^A-Za-z0-9_-]/g,'-')}>
     <Scorecard score={score} hasPrice={true}/>
    </div>}
   </article>;
  })}
 </div>;
}
export function SpatialBuildingCards({buildings}:{buildings:SpatialBuilding[]}){
 const [expanded,setExpanded]=useState('');
 if(!buildings.length)return null;
 return <details className="spatial-building-section" open>
  <summary><span>More rental communities <strong>{buildings.length}</strong></span>
   <small>Rent or availability not confirmed. Explore properties.</small>
  </summary>
  <div className="spatial-building-list">
   {buildings.slice(0,30).map(b=>{const open=expanded===b.id,provider=providerOf(b.providerName);
    const listing=safeListingLink(b.url);
    return <article className="spatial-building-card" key={b.id}>
     <PhotoGallery photos={b.photos} name={b.name} provider={provider}/>
     <div className="mova-building-content">
      <div className="spatial-building-top">
       <div><strong>{b.name}</strong><small>{b.address}</small>
        <small>{b.bedRange} · Verify unit availability</small>
        <strong className="mova-building-price-label">{b.rentRange}</strong>
        <small>Price and unit availability need verification. Community ranges are not individual unit quotes.</small>
        {b.amenities&&b.amenities.length>0&&<small>{b.amenities.slice(0,4).join(' · ')}</small>}
       </div>
       <ScoreBadge score={b.spatial} variant="area"/>
      </div>
      <div className="mova-building-actions">
       <button type="button" onClick={()=>setExpanded(open?'':b.id)}>
        {open?'Hide details':'Why this area?'} {open?<ChevronUp size={15}/>:<ChevronDown size={15}/>}
       </button>
       {listing&&<a className="mova-building-zillow" href={listing} target="_blank"
        rel="noopener noreferrer">{provider==='Zillow'?'View Zillow details':'View Apartments.com details'} <ExternalLink size={12}/></a>}
      </div>
      {open&&<Scorecard score={b.spatial} hasPrice={false}/>}
     </div>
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
