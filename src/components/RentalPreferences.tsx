'use client';
import {Check,RotateCcw,SlidersHorizontal,Sparkles,MapPin} from 'lucide-react';
import {RENTAL_CRITERIA,toggleRankedPreference,type RankedPreference,type RentTier,type RentalCriterion} from '@/lib/rental-preferences';

type Props={preferences:RankedPreference[];rentTier:RentTier;onChange:(prefs:RankedPreference[])=>void;onRentTierChange:(tier:RentTier)=>void};
const MAX=5;
const priceStyles=[
 {key:'budget',label:'Budget-friendly',tip:'Show the lowest available rental prices first'},
 {key:'mid_market',label:'Balanced price',tip:'Show homes closest to your modeled affordability range'},
 {key:'premium',label:'Luxury',tip:'Show higher priced rentals first; luxury amenities are not verified'}
] as const;
const rankOf=(list:RankedPreference[],key:RentalCriterion)=>list.findIndex(x=>x.key===key)+1;

export default function RentalPreferences({preferences,rentTier,onChange,onRentTierChange}:Props){
 const rank=(key:RentalCriterion)=>rankOf(preferences,key);
 const toggle=(key:RentalCriterion)=>onChange(toggleRankedPreference(preferences,key));
 return <section className="card rental-preferences rental-priority-compact" aria-label="Choose rental price style and rank location priorities">
  <div className="rental-priority-header">
   <div>
    <span className="rental-priority-eyebrow"><SlidersHorizontal size={14}/> MAKE IT YOURS</span>
    <h3>What matters most in your next home?</h3>
    <p>First choose your price style. Then tap up to five location priorities. <strong>First tap = #1 priority.</strong></p>
   </div>
   <span className="rental-priority-progress" aria-live="polite"><strong>{preferences.length}</strong> / {MAX} lifestyle ranked</span>
  </div>
  <div className="rental-priority-row rental-price-row">
   <span className="rental-chip-group-title">PRICE STYLE <small>Not ranked</small></span>
   <div className="rental-priority-chips" role="group" aria-label="Price preference, separate from priority ranking">
    {priceStyles.map(p=>{
     const selected=rentTier===p.key ||(rentTier==='above_average'&&p.key==='premium');
     return <button key={p.key} type="button" title={p.tip} aria-pressed={selected}
      className={'rental-priority-chip price-chip'+(selected?' is-selected':'')}
      onClick={()=>onRentTierChange(p.key)}>
      {p.label}{selected&&<Check size={13} aria-hidden="true"/>}
     </button>;
    })}
   </div>
  </div>
  <div className="rental-priority-row">
   <span className="rental-chip-group-title">LIFESTYLE &amp; LOCATION <small>Rank up to 5</small></span>
   <div className="rental-priority-chips" role="group" aria-label="Rank lifestyle and location priorities by click order">
    {RENTAL_CRITERIA.map(c=>{
     const selected=rank(c.key)>0;
     return <button type="button" key={c.key} title={c.detail}
      aria-label={selected?`Rank ${rank(c.key)}: ${c.label}. Click to remove`:`Add ${c.label} as priority ${preferences.length+1}`}
      aria-pressed={selected} className={'rental-priority-chip'+(selected?' is-selected':'')}
      disabled={!selected&&preferences.length>=MAX} onClick={()=>toggle(c.key)}>
      {selected&&<span className="rental-chip-rank">{rank(c.key)}</span>}
      {c.label}{selected&&<Check size={13} aria-hidden="true"/>}
     </button>;
    })}
   </div>
  </div>
  <div className="rental-priority-bottom">
   <p><Sparkles size={14}/> {preferences.length===0?'Choose up to five priorities. Price style is separate.':
    'Ranks are saved in click order. Remove a chip to close the rank gap.'}
    {' '}<span className="rental-priority-source"><MapPin size={12}/> Nearby exploration uses Google Places; matching uses open location data. Commute measurements are requested separately.</span>
    {' '}<strong>No trained preference model is active; MOVA Match compares transparent rules and experimental nearest neighbors.</strong></p>
   {preferences.length>0&&<button type="button" className="rental-priority-reset" onClick={()=>onChange([])}><RotateCcw size={13}/> Clear ranks</button>}
  </div>
 </section>;
}
