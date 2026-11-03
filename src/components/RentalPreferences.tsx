'use client';
import {Check,RotateCcw,SlidersHorizontal,Sparkles} from 'lucide-react';
import {RENTAL_CRITERIA,type RankedPreference,type RentTier,type RentalCriterion,type Importance} from '@/lib/rental-preferences';

type Props={preferences:RankedPreference[];rentTier:RentTier;onChange:(prefs:RankedPreference[])=>void;onRentTierChange:(tier:RentTier)=>void};
const MAX=5;
const priceStyles=[
 {key:'budget',label:'Budget-friendly',tip:'Lowest available listed rents first'},
 {key:'mid_market',label:'Balanced price',tip:'Closer to your modeled affordability range'},
 {key:'premium',label:'Luxury',tip:'Higher listed rents first; luxury amenities are not independently verified'}
] as const;
const preferenceRank=(list:RankedPreference[],key:RentalCriterion)=>list.findIndex(x=>x.key===key)+1;
const orderImportance=(keys:RentalCriterion[]):RankedPreference[]=>keys.slice(0,MAX).map((key,i)=>({key,importance:(5-i) as Importance}));

export default function RentalPreferences({preferences,rentTier,onChange,onRentTierChange}:Props){
 const rank=(key:RentalCriterion)=>preferenceRank(preferences,key);
 const selectedKeys=preferences.map(x=>x.key);
 const toggle=(key:RentalCriterion)=>{
  if(selectedKeys.includes(key))onChange(orderImportance(selectedKeys.filter(x=>x!==key)));
  else if(selectedKeys.length<MAX)onChange(orderImportance([...selectedKeys,key]));
 };
 const priceSelect=(tier:RentTier)=>{
  if(rank('rent')&&rentTier===tier){toggle('rent');return}
  onRentTierChange(tier);
  if(!rank('rent')&&selectedKeys.length<MAX)toggle('rent');
 };
 return <section className="card rental-preferences rental-priority-compact" aria-label="Rank your rental priorities">
  <div className="rental-priority-header">
   <div>
    <span className="rental-priority-eyebrow"><SlidersHorizontal size={14}/> MAKE IT YOURS</span>
    <h3>What matters most in your next home?</h3>
    <p>Tap your top five. <strong>First tap = #1 priority</strong>; each next tap sets the next rank. Tap again to remove.</p>
   </div>
   <span className="rental-priority-progress" aria-live="polite"><strong>{preferences.length}</strong> / {MAX} selected</span>
  </div>
  <div className="rental-priority-row">
   <span className="rental-chip-group-title">PRICE STYLE</span>
   <div className="rental-priority-chips" role="group" aria-label="Preferred rental price style">
    {priceStyles.map(p=>{
     const selected=Boolean(rank('rent'))&&rentTier===p.key;
     const blocked=!rank('rent')&&preferences.length>=MAX;
     return <button key={p.key} type="button" title={p.tip} aria-pressed={selected}
      className={'rental-priority-chip price-chip'+(selected?' is-selected':'')}
      disabled={Boolean(blocked)} onClick={()=>priceSelect(p.key)}>
      {selected&&<span className="rental-chip-rank">{rank('rent')}</span>}
      {p.label}{selected&&<Check size={13} aria-hidden="true"/>}
     </button>;
    })}
   </div>
  </div>
  <div className="rental-priority-row">
   <span className="rental-chip-group-title">LIFESTYLE &amp; LOCATION</span>
   <div className="rental-priority-chips" role="group" aria-label="Rank lifestyle and location priorities">
    {RENTAL_CRITERIA.filter(c=>c.key!=='rent').map(c=>{
     const selected=rank(c.key)>0;
     return <button type="button" key={c.key} title={c.detail} aria-label={selected?`Rank ${rank(c.key)}: ${c.label}. Click to remove`:`Add ${c.label} as priority ${preferences.length+1}`}
      aria-pressed={selected} className={'rental-priority-chip'+(selected?' is-selected':'')}
      disabled={!selected&&preferences.length>=MAX} onClick={()=>toggle(c.key)}>
      {selected&&<span className="rental-chip-rank">{rank(c.key)}</span>}
      {c.label}{selected&&<Check size={13} aria-hidden="true"/>}
     </button>;
    })}
   </div>
  </div>
  <div className="rental-priority-bottom">
   <p><Sparkles size={14}/> {preferences.length===0?'Optional. Explore rentals without choosing anything.':
    'Saved in the order you picked. Price style influences simple list ordering; other priorities are for future ranking.'}
    {' '}<strong>No ML suitability score is claimed yet.</strong></p>
   {preferences.length>0&&<button type="button" className="rental-priority-reset" onClick={()=>onChange([])}><RotateCcw size={13}/> Clear all</button>}
  </div>
 </section>;
}
