'use client';
import {Check,House} from 'lucide-react';
import {BEDROOM_CHOICES,type BedroomChoice} from '@/lib/bedrooms';

export default function BedroomPicker({value,onChange,disabled=false}:{value:BedroomChoice;onChange:(value:BedroomChoice)=>void;disabled?:boolean}){
 return <section className="mova-bedroom-picker" aria-label="Choose rental bedroom count">
  <div className="mova-bedroom-heading">
   <div><span className="mova-filter-eyebrow">STEP 1 · YOUR HOME</span>
    <h3>How much space do you need?</h3>
    <p>Choose the home size you want. We'll match listings to it.</p>
   </div><House size={22} aria-hidden="true"/>
  </div>
  <div className="mova-bedroom-options" role="group" aria-label="Number of bedrooms">
   {BEDROOM_CHOICES.map(item=><button type="button" key={item.key} aria-pressed={value===item.key}
    disabled={disabled} className={'mova-bedroom-option'+(value===item.key?' is-selected':'')}
    onClick={()=>onChange(item.key)}>
    {item.label}{value===item.key&&<Check size={14} aria-hidden="true"/>}
   </button>)}
  </div>
 </section>;
}
