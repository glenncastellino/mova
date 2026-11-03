'use client';
import {ArrowRight,ArrowUpRight,Info,Package,Truck} from 'lucide-react';
import type {GeocodeResult} from '@/lib/types';
import type {Household} from '@/lib/relocation';
type MoveService='self_pack'|'packing_and_transport'|'transport_only';
type Props={origin?:GeocodeResult;destination:GeocodeResult;household:Household;
 movingQuote:number|null;onMovingQuote:(v:number|null)=>void;
 service:MoveService;onService:(v:MoveService)=>void;
 onContinue:()=>void};
const fmt=(n:number)=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',maximumFractionDigits:0}).format(n);
export default function MovingPlanner({origin,destination,household,movingQuote,onMovingQuote,service,onService,onContinue}:Props){
 const departure=origin?.city||origin?.label.split(',')[0]||'your departure city';
 const arrival=destination.city||destination.label.split(',')[0]||'your destination';
 const hasOrigin=Boolean(origin?.label);
 const search=new URLSearchParams({q:'interstate movers and packers '+departure+' to '+arrival+' request quote'}).toString();
 const size=household.adults+household.children;
 return <section className="section moving-step" id="moving">
  <div className="section-title"><div><div className="eyebrow">02 / PLAN YOUR MOVE</div><h2>Get your things there, too.</h2>
   <p>Plan your packing and moving route before choosing a home. Live mover quotes are not connected yet.</p></div></div>
  <div className="moving-route card">
   <div className="moving-route-point"><small>Moving from</small><strong>{departure}</strong></div>
   <Truck size={22} aria-hidden="true"/>
   <div className="moving-route-point"><small>Moving to</small><strong>{arrival}</strong></div>
   <span className="moving-party-badge">{size} {size===1?'person':'people'}</span>
  </div>
  <div className="card moving-quote-workspace">
   <div className="moving-quote-heading"><Package size={22}/><div><h3>Compare how you want to move</h3><p>Choose the service you would request a quote for.</p></div></div>
   <div className="moving-service-grid" role="group" aria-label="Moving service type">
    {([
     {key:'self_pack',name:'I pack, movers transport',desc:'You handle boxes and preparation'},
     {key:'packing_and_transport',name:'Full packing + moving',desc:'Ask for packing, loading and delivery'},
     {key:'transport_only',name:'Transport only',desc:'For items already packed and ready'},
    ] as const).map(x=><button type="button" key={x.key}
     className={'moving-service-option'+(service===x.key?' is-selected':'')}
     onClick={()=>onService(x.key)} aria-pressed={service===x.key}>
     <strong>{x.name}</strong><small>{x.desc}</small>
    </button>)}
   </div>
   <div className="moving-quote-entry">
    <div><strong>Your moving cost estimate</strong><p>Enter a price you received, or your own planning estimate. It will replace MOVA's default moving allowance in the budget.</p></div>
    <label className="moving-price-entry">USD <input type="number" min="0" max="100000" step="1"
     value={movingQuote??''} placeholder="Not entered" aria-label="Your moving estimate in dollars"
     onChange={e=>{const v=e.target.value;onMovingQuote(v===''?null:Math.max(0,Math.min(100000,Number(v)||0)))}}/></label>
   </div>
   <div className="moving-search-actions">
    {hasOrigin?<a className="outline-btn" href={'https://www.google.com/search?'+search} target="_blank" rel="noopener noreferrer">
     Find movers and request quotes <ArrowUpRight size={15}/></a>:<span className="soft-note">Add your departure city in Edit plan to search moving providers for the full route.</span>}
    <button type="button" className="primary-btn" onClick={onContinue}>Explore rentals <ArrowRight size={16}/></button>
   </div>
  </div>
  <p className="moving-disclaimer"><Info size={15}/> {movingQuote===null
   ?'No provider estimate is shown. MOVA currently uses an explicitly labeled planning allowance in the money section.'
   :'Your '+fmt(movingQuote)+' amount is user-entered, not verified by MOVA.'} Actual interstate pricing depends on shipment volume, distance, date, access, insurance and services. Providers and live rate estimates will be researched separately.</p>
 </section>;
}
