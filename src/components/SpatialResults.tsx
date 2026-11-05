'use client';
import {useState} from 'react';
import {MapPin,ChevronDown,ChevronUp,ChevronLeft,ChevronRight,ExternalLink,House,Navigation,ImageOff,Heart,ArrowUpRight} from 'lucide-react';
import type {SpatialRental,SpatialBuilding,SpatialBreakdown} from '@/lib/spatial-accessibility';
import {SPATIAL_CATEGORIES} from '@/lib/spatial-accessibility';
import {currency} from '@/lib/planning';
import {bedroomLabel} from '@/lib/bedrooms';
import {providerHandoff} from '@/lib/rental-shortlist';
import type {RentalCriterion} from '@/lib/rental-preferences';

const colorFor=(key:RentalCriterion)=>key==='commute'?'#1f7b68':SPATIAL_CATEGORIES[key].color;
const percent=(n:number)=>Math.round(n*100);
const providerOf=(value?:string)=>value==='Apartments.com'?'Apartments.com':'Your listing';
function safeListingLink(value?:string){
 try{const u=new URL(value||'');return u.protocol==='https:'&&
  (u.hostname==='apartments.com'||u.hostname.endsWith('.apartments.com'))?u.toString():null}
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
   <div className="mova-rental-no-photo"><ImageOff size={24}/><span>Apartment preview</span></div>}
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
   <div><strong>Why it ranks here</strong><small>Based on the priorities you selected and nearby places.</small></div>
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
   <strong>{metric.score===null?'Not available':metric.score+'/100'}</strong>
   <small className="spatial-metric-explain">{metric.score===null?metric.reason:
    metric.key==='commute'?'Workplace proximity included in your fit':
    (metric.count??0)+' nearby '+metric.label.toLowerCase()+' places considered'}</small>
  </div>)}
  <div className="spatial-score-foot">
   {hasPrice?<span>Affordability fit: <strong>{score.priceScore===null?'Not available':score.priceScore+'/100'}</strong></span>:
    <span>Scores reflect your neighborhood priorities, not the property's amenities or lease terms.</span>}
   <span>Scores are guides based on the priorities you selected.</span>
   <span>Google Places results are a sampled view of the neighborhood.</span>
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
export function SpatialRentalCards({rentals,selectedId,onSelect,remote,shortlistedIds=[],onShortlist,onExploreNearby}:{rentals:SpatialRental[];
 selectedId:string;onSelect:(id:string)=>void;remote:boolean;shortlistedIds?:string[];
 onShortlist?:(id:string)=>void;onExploreNearby?:(id:string)=>void}){
 const [expanded,setExpanded]=useState('');
 if(!rentals.length)return null;
 return <div className="spatial-rental-grid" aria-label="Rentals ranked by user-defined affordability and nearby location priorities">
  {rentals.map((r,i)=>{
   const open=expanded===r.id,score=r.spatial,listing=providerHandoff(r.propertyName||r.address,r.address,r.url);
   const saved=shortlistedIds.includes(r.id);
   const provider=providerOf(r.providerName),name=r.propertyName||r.address;
   const topMetrics=score.metrics.filter(m=>m.score!==null&&m.key!=='commute')
    .sort((a,b)=>b.importance-a.importance).slice(0,2);
   return <article className={'spatial-rental-card'+(selectedId===r.id?' is-selected':'')} key={r.id}>
    <div className="mova-gallery-wrap">
     <PhotoGallery photos={r.photos} name={name} provider={provider}/>
     {onShortlist&&<button type="button" className={'mova-save-heart'+(saved?' is-saved':'')}
      aria-label={saved?'Remove '+name+' from shortlist':'Shortlist '+name}
      aria-pressed={saved} onClick={()=>onShortlist(r.id)}><Heart size={18} fill={saved?'currentColor':'none'}/></button>}
    </div>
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
        {r.rentDisclosure==='total'?'Provider-disclosed total monthly price':'Advertised monthly rent'}
       </p>
       <div className="mova-unit-pills">
        <span>{bedroomLabel(r.bedrooms)}</span>
        {r.bathrooms!==null&&<span>{r.bathrooms} bath</span>}
        {r.sqft!==null&&r.sqft>0&&<span>{r.sqft.toLocaleString()} sqft</span>}
        {r.unitLabel&&<span>Unit {r.unitLabel}</span>}
       </div>
       {r.amenities&&r.amenities.length>0&&<p className="mova-card-amenities">{r.amenities.slice(0,3).join(' · ')}</p>}
       {!remote&&score.metrics.some(m=>m.key==='commute'&&m.score!==null)&&<small><Navigation size={12} aria-hidden="true"/> Workplace proximity included</small>}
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
     <a href={listing.url} target="_blank" rel="noopener noreferrer">
      {listing.exact?'View listing':'Find listing'} <ExternalLink size={13}/></a>
     {saved&&onExploreNearby&&<button type="button" onClick={()=>onExploreNearby(r.id)}>
      Explore nearby <ArrowUpRight size={14}/></button>}
    </div>
    {open&&<div id={'spatial-explain-'+r.id.replace(/[^A-Za-z0-9_-]/g,'-')}>
     <Scorecard score={score} hasPrice={true}/>
    </div>}
   </article>;
  })}
 </div>;
}
export function SpatialBuildingCards({buildings,selectedId,onSelect,shortlistedIds=[],onShortlist,onExploreNearby}:{buildings:SpatialBuilding[];selectedId?:string;
 onSelect?:(id:string)=>void;shortlistedIds?:string[];onShortlist?:(id:string)=>void;onExploreNearby?:(id:string)=>void}){
 const [expanded,setExpanded]=useState('');
 if(!buildings.length)return null;
 return <section className="mova-community-section" aria-label="Apartment communities ranked by neighborhood preferences">
  <div className="mova-community-section-head">
   <div><span className="mova-overline">MATCHES FOR YOUR MOVE</span>
    <h3>Recommended apartments</h3>
    <p>Explore what fits your lifestyle. Open Apartments.com for floorplans and current offers.</p>
   </div>
   <span className="mova-result-count">{buildings.length} places</span>
  </div>
  <div className="mova-community-list">
   {buildings.slice(0,30).map((b,i)=>{
    const open=expanded===b.id,provider=providerOf(b.providerName),saved=shortlistedIds.includes(b.id);
    const listing=providerHandoff(b.name,b.address,b.url),rated=b.spatial.overall!==null;
    const range=b.rentRange&&!/not verified|not shown|unavailable|unknown/i.test(b.rentRange)?b.rentRange:null;
    const top=b.spatial.metrics.filter(m=>m.key!=='commute'&&m.score!==null)
      .sort((a,d)=>d.importance-a.importance).slice(0,2);
    return <article className={'mova-community-card'+(selectedId===b.id?' is-selected':'')} key={b.id}>
     <div className="mova-community-media">
      <PhotoGallery photos={b.photos} name={b.name} provider={provider}/>
      <div className="mova-community-position">#{i+1} recommended</div>
      {onShortlist&&<button type="button" className={'mova-save-heart'+(saved?' is-saved':'')}
       aria-label={saved?'Remove '+b.name+' from shortlist':'Shortlist '+b.name}
       aria-pressed={saved} onClick={()=>onShortlist(b.id)}><Heart size={19} fill={saved?'currentColor':'none'}/></button>}
     </div>
     <div className="mova-community-content">
      <div className="mova-community-heading">
       <div><h4>{b.name}</h4><p><MapPin size={13} aria-hidden="true"/>{b.address}</p></div>
       {rated&&<div className="mova-community-score"><strong>{b.spatial.overall}</strong><span>area fit</span></div>}
      </div>
      {range&&<div className="mova-community-rent"><strong>{range}</strong><span>Advertised rent range / month</span></div>}
      {b.bedRange&&<div className="mova-community-specs"><House size={13}/>{b.bedRange}</div>}
      {b.amenities&&b.amenities.length>0&&<div className="mova-community-amenities">
       {b.amenities.slice(0,3).map((amenity,j)=><span key={j}>{amenity}</span>)}
      </div>}
      {top.length>0&&<div className="mova-community-insights">
       {top.map(m=><span key={m.key}><i style={{background:colorFor(m.key)}}/>{m.label}: {m.score}/100</span>)}
      </div>}
      <div className="mova-community-actions">
       <a href={listing.url} target="_blank" rel="noopener noreferrer"
        className="mova-community-primary">{listing.exact?'View listing':'Find listing'} <ExternalLink size={15}/></a>
       {onSelect&&<button type="button" onClick={()=>onSelect(b.id)}
        className="mova-community-map-btn"><MapPin size={15}/> Show on map</button>}
       {saved&&onExploreNearby&&<button type="button" className="mova-community-nearby"
        onClick={()=>onExploreNearby(b.id)}>Explore nearby <ArrowUpRight size={15}/></button>}
       <button type="button" onClick={()=>setExpanded(open?'':b.id)}
        aria-expanded={open} className="mova-community-why">
        {open?'Hide match details':'Why this area?'} {open?<ChevronUp size={14}/>:<ChevronDown size={14}/>}
       </button>
      </div>
      {open&&<Scorecard score={b.spatial} hasPrice={false}/>}
     </div>
    </article>
   })}
  </div>
 </section>;
}
export const SpatialMetricLegend=({kinds=[]}:{kinds?:RentalCriterion[]})=>{
 const choices=Object.entries(SPATIAL_CATEGORIES).filter(([kind])=>kinds.includes(kind as RentalCriterion));
 return <div className="spatial-map-legend">
  {choices.map(([kind,v])=><span key={kind}><i style={{background:v.color}}/>{v.label}</span>)}
  <small>Colored pins show sampled Google Places locations</small>
 </div>;
};
