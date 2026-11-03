'use client';
import {ArrowRight,ArrowUpRight,CalendarDays,Check,HeartHandshake,Info,Package,Truck} from 'lucide-react';
import type {GeocodeResult} from '@/lib/types';
import type {Household} from '@/lib/relocation';

type MoveService='self_pack'|'packing_and_transport'|'transport_only';
export type MoveLoad='boxes'|'studio'|'one_bed'|'two_bed'|'three_plus';
type Props={
 origin?:GeocodeResult;destination:GeocodeResult;household:Household;
 movingQuote:number|null;onMovingQuote:(v:number|null)=>void;
 service:MoveService;onService:(v:MoveService)=>void;
 load:MoveLoad|'';onLoad:(v:MoveLoad)=>void;
 pickupDate:string;onPickupDate:(v:string)=>void;
 onContinue:()=>void;
};
const fmt=(n:number)=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',maximumFractionDigits:0}).format(n);
const loads=[
 {key:'boxes',label:'Boxes only'},{key:'studio',label:'Studio'},
 {key:'one_bed',label:'1 bedroom'},{key:'two_bed',label:'2 bedrooms'},
 {key:'three_plus',label:'3+ bedrooms'}
] as const;
const providers:Record<MoveService,{name:string;description:string}[]>={
 self_pack:[
  {name:'U-Pack',description:'Trailer or moving container options; you load, they drive.'},
  {name:'U-Box',description:'You pack a container; transport and storage may be available.'},
  {name:'PODS',description:'Portable containers with loading flexibility and storage options.'}
 ],
 packing_and_transport:[
  {name:'Full-service moving companies',description:'Request packing, loading, transport and unloading in one quote.'},
  {name:'Partial packing services',description:'Ask whether a mover can pack only fragile or bulky items.'}
 ],
 transport_only:[
  {name:'U-Haul',description:'Compare one-way truck sizes and mileage terms.'},
  {name:'Penske',description:'Compare one-way rentals and optional protection.'},
  {name:'Budget Truck',description:'Compare rental rates, fuel and mileage rules.'}
 ]
};
export default function MovingPlanner({origin,destination,household,movingQuote,onMovingQuote,service,onService,load,onLoad,pickupDate,onPickupDate,onContinue}:Props){
 const departure=origin?.city||origin?.label.split(',')[0]||'Your departure city';
 const arrival=destination.city||destination.label.split(',')[0]||'Your destination';
 const hasOrigin=Boolean(origin?.label);
 const isProfessional=service!=='transport_only';
 const size=household.adults+household.children;
 const selectedLabel=service==='self_pack'?'self-pack moving containers or trailers':
  service==='packing_and_transport'?'full-service movers':'one-way moving truck rentals';
 const query=[selectedLabel,'from',departure,'to',arrival,loads.find(x=>x.key===load)?.label||'',
  pickupDate||'','request quote'].filter(Boolean).join(' ');
 const search='https://www.google.com/search?'+new URLSearchParams({q:query}).toString();
 const cityQuery=(q:string)=>'https://www.google.com/search?'+new URLSearchParams({q:q+' near '+departure}).toString();
 return <section className="section moving-step" id="moving">
  <div className="section-title"><div><div className="eyebrow">02 / PLAN YOUR MOVE</div>
   <h2>Get your things there, too.</h2>
   <p>Compare moving methods for your route. Select how you want to move, then explore providers and request a quote.</p>
  </div></div>

  <div className="moving-route card" aria-label={'Moving from '+departure+' to '+arrival}>
   <div className="moving-route-endpoints">
    <div className="moving-route-point"><small>MOVING FROM</small><strong>{departure}</strong></div>
    <div className="moving-route-point moving-route-destination"><small>MOVING TO</small><strong>{arrival}</strong></div>
   </div>
   <div className="moving-route-track" aria-hidden="true">
    <span className="moving-route-dot is-origin"/>
    <span className="moving-route-line"/>
    <span className="moving-route-truck"><Truck size={30} strokeWidth={2.1}/></span>
    <span className="moving-route-dot is-destination"/>
   </div>
   <div className="moving-route-caption"><span>From your old place to your next chapter</span>
    <span className="moving-party-badge">{size} {size===1?'person':'people'} moving</span></div>
  </div>

  <div className="card moving-quote-workspace">
   <div className="moving-quote-heading"><Package size={22}/><div><h3>How would you like to move?</h3>
    <p>Choose one method to see its options below. Switch anytime to compare.</p></div></div>
   <div className="moving-method-grid" role="group" aria-label="Choose moving method">
    <button type="button" className={'moving-method-card'+(isProfessional?' is-selected':'')}
     onClick={()=>onService(isProfessional?service:'self_pack')} aria-pressed={isProfessional}>
     <span className="moving-method-top"><Truck size={24}/>{isProfessional&&<Check size={18}/>}</span>
     <strong>Professional transport</strong>
     <small>A company transports your belongings. Choose whether you pack or they pack.</small>
    </button>
    <button type="button" className={'moving-method-card'+(!isProfessional?' is-selected':'')}
     onClick={()=>onService('transport_only')} aria-pressed={!isProfessional}>
     <span className="moving-method-top"><Truck size={24}/>{!isProfessional&&<Check size={18}/>}</span>
     <strong>DIY truck rental</strong>
     <small>Rent a truck, load it and drive your belongings yourself.</small>
    </button>
   </div>

   <div className="moving-method-details" aria-live="polite">
    {isProfessional?<>
     <div className="moving-detail-heading"><strong>Who will do the packing?</strong>
      <p>Both options transport your things without you driving the moving truck.</p></div>
     <div className="moving-packing-options" role="group" aria-label="Choose professional packing">
      <button type="button" className={'moving-packing-card'+(service==='self_pack'?' is-selected':'')}
       onClick={()=>onService('self_pack')} aria-pressed={service==='self_pack'}>
       <strong>Self-pack, company transports</strong>
       <small>You pack and load. A company drives the container or trailer.</small>
       <span>U-Pack · U-Box · PODS</span>
      </button>
      <button type="button" className={'moving-packing-card'+(service==='packing_and_transport'?' is-selected':'')}
       onClick={()=>onService('packing_and_transport')} aria-pressed={service==='packing_and_transport'}>
       <strong>Full-service packing &amp; moving</strong>
       <small>Professionals pack, load, transport and unload.</small>
       <span>More convenient · generally higher cost</span>
      </button>
     </div>
    </>:<div className="moving-diy-details">
      <strong>Drive a rental truck yourself</strong>
      <p>Compare U-Haul, Penske or Budget. You'll handle the drive, fuel and unloading. You can hire local loading helpers separately.</p>
     </div>}
    <div className="moving-provider-intro">
     <strong>Explore {isProfessional?(service==='self_pack'?'self-pack transport':'full-service moving'):'DIY rental'} options</strong>
     <small>Provider examples, not live results. Actual rates depend on your route, shipment size and dates.</small>
    </div>
    <div className="moving-provider-examples">{providers[service].map(p=><div className="moving-provider-example" key={p.name}>
     <strong>{p.name}</strong><small>{p.description}</small></div>)}</div>
   </div>

   <div className="moving-trip-details">
    <div><strong>How much are you moving?</strong><p>Choose the closest shipment size for comparing quotes.</p>
     <div className="moving-load-options" role="group" aria-label="Shipment size">
      {loads.map(o=><button type="button" key={o.key} className={'moving-load-chip'+(load===o.key?' is-selected':'')}
       onClick={()=>onLoad(o.key)} aria-pressed={load===o.key}>{o.label}</button>)}
     </div>
    </div>
    <label className="moving-pickup-date"><span><CalendarDays size={16}/> Preferred pickup date</span>
     <input type="date" value={pickupDate} onChange={e=>onPickupDate(e.target.value)}/>
     <small>Optional; confirm pickup and delivery windows with the provider.</small>
    </label>
   </div>

   <details className="moving-downsize">
    <summary><HeartHandshake size={19}/><span><strong>Move less, save more</strong><small>Explore selling, donating or recycling before you pay to transport everything.</small></span></summary>
    <div className="moving-downsize-grid">
     <div><strong>Sell</strong><small>Find local furniture and secondhand marketplaces.</small>
      {hasOrigin&&<a href={cityQuery('sell used furniture')} target="_blank" rel="noopener noreferrer">Explore local selling <ArrowUpRight size={13}/></a>}</div>
     <div><strong>Donate</strong><small>Find donation drop-offs and ask about item acceptance or pickup.</small>
      {hasOrigin&&<a href={cityQuery('furniture clothes donation drop off pickup')} target="_blank" rel="noopener noreferrer">Find donation options <ArrowUpRight size={13}/></a>}</div>
     <div><strong>Recycle</strong><small>Look for city-approved recycling and bulky-item programs.</small>
      {hasOrigin&&<a href={cityQuery('bulky item furniture recycling')} target="_blank" rel="noopener noreferrer">Find recycling options <ArrowUpRight size={13}/></a>}</div>
    </div>
    {!hasOrigin&&<small>Add an origin city in Edit plan to find local donation and recycling options.</small>}
   </details>

   <div className="moving-quote-entry">
    <div><strong>Your moving cost estimate</strong><p>Optional: enter a quote you've received. It replaces MOVA's default moving allowance in Money.</p></div>
    <label className="moving-price-entry">USD <input type="number" min="0" max="100000" step="1"
     value={movingQuote??''} placeholder="Not entered" aria-label="Your moving estimate in dollars"
     onChange={e=>{const v=e.target.value;onMovingQuote(v===''?null:Math.max(0,Math.min(100000,Number(v)||0)))}}/></label>
   </div>
   <div className="moving-search-actions">
    {hasOrigin?<a className="outline-btn" href={search} target="_blank" rel="noopener noreferrer">
     Find providers &amp; request quotes <ArrowUpRight size={15}/></a>:
     <span className="soft-note">Add your departure city in Edit plan to search movers for the full route.</span>}
    <button type="button" className="primary-btn" onClick={onContinue}>Explore rentals <ArrowRight size={16}/></button>
   </div>
  </div>
  <p className="moving-disclaimer"><Info size={15}/> {movingQuote===null
   ?'No provider estimate is shown. MOVA currently uses an explicitly labeled planning allowance in the money section.'
   :'Your '+fmt(movingQuote)+' amount is user-entered, not verified by MOVA.'} Live mover quotes are not connected yet. Rates depend on shipment size, route, timing, insurance, access and included services.</p>
 </section>;
}
