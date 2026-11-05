'use client';
import {ChevronDown,ChevronUp,Check,RotateCcw,SlidersHorizontal} from 'lucide-react';
import {useState} from 'react';
import {RENTAL_CRITERIA,toggleRankedPreference,type RankedPreference,type RentTier,type RentalCriterion} from '@/lib/rental-preferences';

type Props={preferences:RankedPreference[];rentTier:RentTier;onChange:(prefs:RankedPreference[])=>void;onRentTierChange:(tier:RentTier)=>void;disabled?:boolean};
const MAX=5;
const QUICK_CHOICES=new Set<RentalCriterion>(['commute','grocery','food','transit','parks']);
const priceStyles=[
 {key:'budget',label:'Best value',tip:'Favor lower rents'},
 {key:'mid_market',label:'Balanced',tip:'Balance rent and your other preferences'},
 {key:'premium',label:'Premium',tip:'Favor higher-priced rentals; amenities are not automatically verified'}
] as const;
const rankOf=(list:RankedPreference[],key:RentalCriterion)=>list.findIndex(x=>x.key===key)+1;

export default function RentalPreferences({preferences,rentTier,onChange,onRentTierChange,disabled=false}:Props){
 const [showAll,setShowAll]=useState(false);
 const rank=(key:RentalCriterion)=>rankOf(preferences,key);
 const toggle=(key:RentalCriterion)=>onChange(toggleRankedPreference(preferences,key));
 return <section className="card rental-preferences rental-priority-compact mova-preference-clean"
  aria-label="Choose rental price and neighborhood priorities">
  <div className="rental-priority-header">
   <div>
    <span className="rental-priority-eyebrow"><SlidersHorizontal size={14}/> STEP 2 · MAKE IT YOURS</span>
    <h3>What should be nearby?</h3>
    <p>Choose up to five. Your first choice has the highest priority.</p>
   </div>
   <span className="rental-priority-progress" aria-live="polite">{preferences.length} of {MAX} selected</span>
  </div>
  <div className="rental-priority-row">
   <div className="mova-filter-row-head"><span className="rental-chip-group-title">LIFESTYLE &amp; LOCATION</span>
    {preferences.length>0&&<button type="button" className="rental-priority-reset"
     disabled={disabled} onClick={()=>onChange([])}><RotateCcw size={13}/> Reset</button>}
   </div>
   <div className="rental-priority-chips" role="group" aria-label="Choose lifestyle and location priorities">
    {RENTAL_CRITERIA.filter(c=>showAll||QUICK_CHOICES.has(c.key)||rank(c.key)>0).map(c=>{
     const selected=rank(c.key)>0;
     return <button type="button" key={c.key} title={c.detail}
      aria-label={selected?`${c.label}, priority ${rank(c.key)}. Remove`:`Add ${c.label} as priority ${preferences.length+1}`}
      aria-pressed={selected} className={'rental-priority-chip'+(selected?' is-selected':'')}
      disabled={disabled||(!selected&&preferences.length>=MAX)} onClick={()=>toggle(c.key)}>
      {selected&&<span className="rental-chip-rank">{rank(c.key)}</span>}
      {c.label}{selected&&<Check size={13} aria-hidden="true"/>}
     </button>;
    })}
   </div>
   <button type="button" className="mova-more-priorities" disabled={disabled}
    aria-expanded={showAll} onClick={()=>setShowAll(x=>!x)}>
    {showAll?'Fewer options':'More nearby options'} {showAll?<ChevronUp size={14}/>:<ChevronDown size={14}/>}
   </button>
  </div>
  <div className="rental-priority-row rental-price-row">
   <span className="rental-chip-group-title">RENT PREFERENCE <small>Separate from lifestyle</small></span>
   <div className="rental-priority-chips" role="group" aria-label="How to prioritize rental prices">
    {priceStyles.map(p=>{
     const selected=rentTier===p.key||(rentTier==='above_average'&&p.key==='premium');
     return <button type="button" key={p.key} title={p.tip} aria-pressed={selected}
      className={'rental-priority-chip price-chip'+(selected?' is-selected':'')}
      disabled={disabled} onClick={()=>onRentTierChange(p.key)}>
      {p.label}{selected&&<Check size={13} aria-hidden="true"/>}
     </button>;
    })}
   </div>
  </div>
 </section>;
}
