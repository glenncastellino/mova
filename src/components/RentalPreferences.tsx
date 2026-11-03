'use client';
import {Check,SlidersHorizontal,Sparkles} from 'lucide-react';
import {RENTAL_CRITERIA,RENT_TIERS,type RankedPreference,type RentTier,type Importance,type RentalCriterion} from '@/lib/rental-preferences';
type Props={preferences:RankedPreference[];rentTier:RentTier;onChange:(prefs:RankedPreference[])=>void;onRentTierChange:(tier:RentTier)=>void};
export default function RentalPreferences({preferences,rentTier,onChange,onRentTierChange}:Props){
 const chosen=new Map(preferences.map(p=>[p.key,p.importance]));
 const toggle=(key:RentalCriterion)=>{
  if(chosen.has(key))onChange(preferences.filter(p=>p.key!==key));
  else if(preferences.length<5)onChange([...preferences,{key,importance:3}]);
 };
 return <section className="card rental-preferences" aria-label="Personalized rental preferences">
  <div className="rental-preferences-header">
   <div><span className="rental-preferences-eyebrow"><SlidersHorizontal size={15}/> YOUR HOME PRIORITIES</span>
    <h3>What matters most to you?</h3>
    <p>Choose up to <strong>5 priorities</strong>, then rate each from 1 (nice to have) to 5 (essential).</p>
   </div>
   <span className="rental-preferences-count">{preferences.length}/5 chosen</span>
  </div>
  <div className="rental-preferences-grid">
   {RENTAL_CRITERIA.map(c=>{
    const active=chosen.has(c.key);
    return <div className={'rental-preference-item'+(active?' is-selected':'')} key={c.key}>
     <label className="rental-preference-toggle">
      <input type="checkbox" checked={active} disabled={!active&&preferences.length>=5} onChange={()=>toggle(c.key)}/>
      <span className="rental-preference-check"><Check size={13}/></span>
      <span className="rental-preference-copy"><strong>{c.label}</strong><small>{c.detail}</small></span>
     </label>
     {active&&<label className="rental-preference-weight">Importance
      <select aria-label={'Importance of '+c.label} value={chosen.get(c.key)}
       onChange={e=>onChange(preferences.map(p=>p.key===c.key?{...p,importance:Number(e.target.value) as Importance}:p))}>
       {[1,2,3,4,5].map(n=><option key={n} value={n}>{n}/5</option>)}
      </select></label>}
    </div>;
   })}
  </div>
  {chosen.has('rent')&&<label className="rental-tier-control">
   Rent style <select aria-label="Preferred rental price category" value={rentTier} onChange={e=>onRentTierChange(e.target.value as RentTier)}>
    {RENT_TIERS.map(x=><option key={x.key} value={x.key}>{x.label}</option>)}
   </select><small>These categories will eventually be defined relative to verified local rental prices, not arbitrary dollar thresholds.</small>
  </label>}
  <p className="rental-preferences-disclaimer"><Sparkles size={15}/>
   {preferences.length?'Saved for your future personalized ranking.':'Optional: you can browse homes without choosing priorities.'}
   {' '}The current listing order still uses basic affordability and location rules. <strong>No ML suitability score is claimed yet.</strong>
  </p>
 </section>;
}
