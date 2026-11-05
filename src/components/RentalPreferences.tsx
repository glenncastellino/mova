'use client';
import {ChevronDown,ChevronUp,Check,RotateCcw,SlidersHorizontal} from 'lucide-react';
import {useState} from 'react';
import {RENTAL_CRITERIA,toggleRankedPreference,type RankedPreference,type RentalCriterion} from '@/lib/rental-preferences';

type Props={preferences:RankedPreference[];onChange:(prefs:RankedPreference[])=>void;disabled?:boolean};
const MAX=5;
const QUICK_CHOICES=new Set<RentalCriterion>(['commute','grocery','food','transit','parks']);
const rankOf=(list:RankedPreference[],key:RentalCriterion)=>list.findIndex(x=>x.key===key)+1;

export default function RentalPreferences({preferences,onChange,disabled=false}:Props){
 const [showAll,setShowAll]=useState(false);
 const rank=(key:RentalCriterion)=>rankOf(preferences,key);
 const toggle=(key:RentalCriterion)=>onChange(toggleRankedPreference(preferences,key));
 return <section className="card rental-preferences rental-priority-compact mova-preference-clean"
  aria-label="Choose neighborhood priorities">
  <div className="rental-priority-header">
   <div>
    <span className="rental-priority-eyebrow"><SlidersHorizontal size={14}/> YOUR NEIGHBORHOOD</span>
    <h3>What makes an area feel like home?</h3>
    <p>Pick the places that matter most. MOVA ranks apartments around your priorities.</p>
   </div>
   <span className="rental-priority-progress" aria-live="polite">{preferences.length} / {MAX} priorities</span>
  </div>
  <div className="rental-priority-row">
   <div className="mova-filter-row-head"><span className="rental-chip-group-title">SELECT IN PRIORITY ORDER</span>
    {preferences.length>0&&<button type="button" className="rental-priority-reset"
     disabled={disabled} onClick={()=>onChange([])}><RotateCcw size={13}/> Clear</button>}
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
    {showAll?'Show fewer':'More nearby options'} {showAll?<ChevronUp size={14}/>:<ChevronDown size={14}/>}
   </button>
  </div>
 </section>;
}
