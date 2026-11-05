'use client';
import {useState} from 'react';
import {MapPin,ChevronDown,ChevronUp,ExternalLink,ShieldCheck,ShieldAlert} from 'lucide-react';
import type {SpatialRental,SpatialBuilding,SpatialBreakdown} from '@/lib/spatial-accessibility';
import {SPATIAL_CATEGORIES} from '@/lib/spatial-accessibility';
import {currency} from '@/lib/planning';
import type {RentalCriterion} from '@/lib/rental-preferences';

const colorFor=(key:RentalCriterion)=>key==='commute'?'#227c6a':SPATIAL_CATEGORIES[key].color;
const percent=(n:number)=>Math.round(n*100);
function safeListingLink(value?:string){
 try{const u=new URL(value||'');return u.protocol==='https:'&&['zillow.com','www.zillow.com'].includes(u.hostname)?u.toString():null}
 catch{return null}
}
function Scorecard({score,hasPrice}:{score:SpatialBreakdown;hasPrice:boolean}){
 return <div className="spatial-breakdown" aria-label="Spatial match score breakdown">
  <div className="spatial-breakdown-head">
   <div><strong>Why this location?</strong><small>{score.description}</small></div>
   <span>{percent(score.confidence)}% evidence coverage</span>
  </div>
  {score.metrics.length===0&&<p className="spatial-missing">Choose priorities above to compare groceries, work, shopping, food, healthcare, transit and more.</p>}
  {score.metrics.map(metric=><div className="spatial-metric" key={metric.key}>
   <div className="spatial-metric-name"><span className="spatial-color-dot" style={{background:colorFor(metric.key)}}/>
    <span>{metric.label}</span><small>weight {metric.importance}/5</small></div>
   <div className="spatial-metric-track"><div style={{width:(metric.score??0)+'%',background:metric.score===null?'transparent':colorFor(metric.key)}}/></div>
   <strong>{metric.score===null?'Unknown':metric.score+'/100'}</strong>
   <small className="spatial-metric-explain">{metric.score===null?metric.reason:
    metric.key==='commute'?'Work is '+metric.nearestKm+' km away (straight line)':
    (metric.count??0)+' nearby · closest '+(metric.nearestKm??'?')+' km'}</small>
  </div>)}
  <div className="spatial-score-foot">
   {hasPrice?<span><strong>Price-fit: {score.priceScore??'Unknown'}/100</strong> · Based on chosen rent style and salary guidance</span>:
    <span>Price-fit: unknown · Zillow has not provided a numeric price</span>}
   <span>{score.sources.length?'Sources: '+score.sources.join(' · '):'No complete amenity evidence for this property'}</span>
   <span>With lifestyle evidence: 80% selected priorities + 20% price fit. Missing categories are excluded, not treated as poor neighborhoods.</span>
   <span>Proximity is calculated from coordinates; driving, transit and walking times require routing.</span>
  </div>
 </div>
}
export function SpatialRentalCards({rentals,selectedId,onSelect,remote}:{rentals:SpatialRental[];
 selectedId:string;onSelect:(id:string)=>void;remote:boolean}){
 const [expanded,setExpanded]=useState<string>('');
 if(!rentals.length)return null;
 return <div className="spatial-rental-grid" aria-label="Ranked rentals by spatial match">
  {rentals.map((r,i)=>{
   const open=expanded===r.id,score=r.spatial,listing=safeListingLink(r.url);
   return <article className={'spatial-rental-card'+(selectedId===r.id?' is-selected':'')} key={r.id}>
    <button type="button" className="spatial-rental-primary" onClick={()=>onSelect(r.id)} aria-label={'Select '+r.address+' on map'}>
     <div className="spatial-rental-top"><span className="spatial-rank">#{i+1} matched home</span>
      <span className={'spatial-reliability '+(score.status==='supported'?'strong':'partial')}>
       {score.status==='supported'?<ShieldCheck size={13}/>:<ShieldAlert size={13}/>}
       {score.status==='supported'?'Mapped evidence':'Provisional'}</span>
     </div>
     <div className="spatial-rental-main">
      <div className="spatial-rental-photo" aria-hidden="true"><MapPin size={28}/><span>Mapped Zillow rental</span></div>
      <div className="spatial-rental-copy"><h3>{r.address}</h3><p>{r.bedrooms??'?'} beds · {r.bathrooms??'?'} baths{r.sqft?' · '+r.sqft.toLocaleString()+' sq ft':''}</p>
       <strong>{currency(r.price)} <small>/ month</small></strong>
       {!remote&&<small>{r.spatial.nearestWorkKm??'?'} km straight-line to work</small>}
      </div>
      <div className="spatial-rental-grade">
       <strong>{score.overall??'—'}<small>/100</small></strong>
       <span>{score.status==='price_only'?'Price fit only':'Spatial fit'}</span>
      </div>
     </div>
    </button>
    <div className="spatial-rental-bottom">
     <button type="button" onClick={()=>setExpanded(open?'':r.id)} aria-expanded={open}
      aria-controls={'spatial-explain-'+r.id.replace(/[^A-Za-z0-9_-]/g,'-')}>
      {open?'Hide':'See'} category scores {open?<ChevronUp size={15}/>:<ChevronDown size={15}/>}
     </button>
     {listing&&<a href={listing} target="_blank" rel="noopener noreferrer">View on Zillow <ExternalLink size={13}/></a>}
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
 return <section className="spatial-building-section">
  <h3>{buildings.length} more mapped rental leads <small>Price not reported by Zillow</small></h3>
  {buildings.slice(0,30).map((b,i)=>{const open=expanded===b.id;return <article className="spatial-building-card" key={b.id}>
   <div className="spatial-building-top"><div><span>#{i+1} · area fit</span><strong>{b.name}</strong>
    <small>{b.address} · {b.bedRange}</small></div><div className="spatial-rental-grade"><strong>{b.spatial.overall??'—'}<small>/100</small></strong><span>Location only</span></div></div>
   <button type="button" onClick={()=>setExpanded(open?'':b.id)}>{open?'Hide':'View'} spatial scores {open?<ChevronUp size={15}/>:<ChevronDown size={15}/>}</button>
   {open&&<Scorecard score={b.spatial} hasPrice={false}/>}
  </article>})}
 </section>;
}
export const SpatialMetricLegend=()=>{
 const colors=Object.entries(SPATIAL_CATEGORIES);
 return <div className="spatial-map-legend"><strong>Location layers</strong>
 {colors.map(([kind,v])=><span key={kind}><i style={{background:v.color}}/>{v.label}</span>)}
 <small>Rental pins use Zillow · colored points use Google Places (New)</small></div>;
};
