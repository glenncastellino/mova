'use client';

import {ArrowRight,ArrowUpRight,CalendarDays,Check,HeartHandshake,Info,Package,Plane,Truck,Box,Boxes,ShieldCheck,Sparkles,Wallet,MapPin} from 'lucide-react';
import type {GeocodeResult} from '@/lib/types';
import type {Household} from '@/lib/relocation';
import {
 approximateSeparationKm,costBenchmarks,methodDetails,movingProviders,
 movaPlanningAllowance,priceReferences,recommendationReason,recommendedMethod,shipmentSizes
} from '@/lib/moving-guidance';
import type {MoveLoad,MoveService} from '@/lib/moving-guidance';
export type {MoveLoad,MoveService} from '@/lib/moving-guidance';

type Props={
 origin?:GeocodeResult;destination:GeocodeResult;household:Household;
 movingQuote:number|null;onMovingQuote:(v:number|null)=>void;
 service:MoveService;onService:(v:MoveService)=>void;
 load:MoveLoad|'';onLoad:(v:MoveLoad)=>void;
 pickupDate:string;onPickupDate:(v:string)=>void;
 onContinue:()=>void;onFlights:()=>void;
};
const fmt=(n:number)=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',maximumFractionDigits:0}).format(n);
const methodIcon:Record<MoveService,typeof Truck>={air:Plane,parcel:Box,transport_only:Truck,self_pack:Package,packing_and_transport:Boxes};
const methodTag:Record<MoveService,string>={air:'Travel light',parcel:'Pay per box',transport_only:'You drive',self_pack:'They drive',packing_and_transport:'They do it all'};
const choicesFor=(load:MoveLoad|''):MoveService[]=>load==='bags'
 ?['air','parcel','transport_only','self_pack']
 :load==='boxes'
 ?['transport_only','parcel','self_pack','packing_and_transport']
 :['self_pack','packing_and_transport','transport_only'];

export default function MovingPlanner({
 origin,destination,household,movingQuote,onMovingQuote,service,onService,load,onLoad,
 pickupDate,onPickupDate,onContinue,onFlights
}:Props){
 const departure=origin?.city||origin?.label.split(',')[0]||'Your departure city';
 const arrival=destination.city||destination.label.split(',')[0]||'Your destination';
 const hasOrigin=Boolean(origin?.label);
 const people=household.adults+household.children;
 const km=approximateSeparationKm(origin,destination);
 const recommended=recommendedMethod(load);
 const reason=recommendationReason(load,km);
 const available=choicesFor(load);
 const isProfessional=service==='self_pack'||service==='packing_and_transport';
 const method=methodDetails[service];
 const benchmark=costBenchmarks[service];
 const allowance=movaPlanningAllowance(service,load,km);
 const isBenchmarkRelevant=allowance!==null;
 const query=[
  method.title,'from',departure,'to',arrival,shipmentSizes.find(x=>x.key===load)?.label||'',
  pickupDate||'','quote'
 ].filter(Boolean).join(' ');
 const search='https://www.google.com/search?'+new URLSearchParams({q:query}).toString();
 const cityQuery=(q:string)=>'https://www.google.com/search?'+new URLSearchParams({q:q+' near '+departure}).toString();
 const selectLoad=(v:MoveLoad)=>{onLoad(v);onService(recommendedMethod(v));};
 const displayPrice=benchmark?fmt(benchmark.low)+'–'+fmt(benchmark.high):null;

 return <section className="section moving-step" id="moving">
  <div className="section-title moving-hero-title"><div>
   <div className="eyebrow">02 / PLAN YOUR MOVE <span className="moving-hero-badge"><Sparkles size={12}/> MOVA GUIDE</span></div>
   <h2>Take the right stuff. <em>The right way.</em></h2>
   <p>Tell us what is coming with you. We will narrow the options, surface real providers and show honest cost guides.</p>
  </div></div>

  <div className="moving-route card" aria-label={'Moving from '+departure+' to '+arrival}>
   <div className="moving-route-endpoints">
    <div className="moving-route-point"><small><MapPin size={12}/> MOVING FROM</small><strong>{departure}</strong></div>
    <div className="moving-route-point moving-route-destination"><small><MapPin size={12}/> MOVING TO</small><strong>{arrival}</strong></div>
   </div>
   <div className="moving-route-track" aria-hidden="true">
    <span className="moving-route-dot is-origin"/>
    <span className="moving-route-line"/>
    <span className="moving-route-truck"><Truck size={28} strokeWidth={2.1}/></span>
    <span className="moving-route-dot is-destination"/>
   </div>
   <div className="moving-route-caption">
    <span>One move, a fresh start.</span>
    <span className="moving-party-badge">{people} {people===1?'person':'people'} moving</span>
   </div>
  </div>

  <div className="moving-size-panel card">
   <div className="moving-step-head"><span className="moving-step-counter">01</span><div>
    <h3>How much are you bringing?</h3>
    <p>Pick the closest match. This shapes the recommendation below.</p>
   </div></div>
   <div className="moving-size-grid" role="group" aria-label="How much are you moving">
    {shipmentSizes.map((o)=><button type="button" key={o.key}
      className={'moving-size-tile'+(load===o.key?' is-selected':'')}
      onClick={()=>selectLoad(o.key)} aria-pressed={load===o.key}>
      <span className="moving-size-symbol" aria-hidden="true">{o.symbol}</span>
      <strong>{o.label}</strong><small>{o.detail}</small>
      {load===o.key&&<Check size={15} className="moving-size-check" aria-hidden="true"/>}
    </button>)}
   </div>
   <div className="moving-size-footnote"><Info size={15}/> Have furniture but only a few boxes? Choose the smallest home-size option so we do not understate your move.</div>
  </div>

  <div className="moving-quote-workspace card">
   <div className="moving-step-head"><span className="moving-step-counter">02</span><div>
    <h3>How should it get there?</h3>
    <p>MOVA suggests a starting point, not a restriction. Choose any approach that fits you.</p>
   </div></div>
   <div className="moving-smart-pick" aria-live="polite">
    <span className="moving-pick-icon"><Sparkles size={23}/></span>
    <div><span className="moving-pick-label">{load?'MOVA RECOMMENDS':'START WITH YOUR SHIPMENT SIZE'}</span>
     <strong>{load?methodDetails[recommended].title:'Your best-fit route starts above'}</strong>
     <p>{reason}</p>
     {load==='bags'&&<button type="button" className="moving-inline-link" onClick={onFlights}>Compare flights <ArrowRight size={14}/></button>}
     {load==='boxes'&&km!==null&&km>800&&<button type="button" className="moving-inline-link" onClick={()=>onService('parcel')}>Compare shipping boxes <ArrowRight size={14}/></button>}
    </div>
   </div>
   <div className="moving-method-grid" role="group" aria-label="Choose moving method">
    {available.map((key)=>{
     const Icon=methodIcon[key],selected=key===service;
     return <button type="button" key={key} onClick={()=>onService(key)} aria-pressed={selected}
       className={'moving-method-card'+(selected?' is-selected':'')+(load&&key===recommended?' is-recommended':'')}>
       <span className="moving-method-top"><span className="moving-method-icon"><Icon size={22}/></span>
        {selected?<Check size={19}/>:load&&key===recommended?<span className="moving-method-pick">OUR PICK</span>:null}
       </span>
       <strong>{methodDetails[key].title}</strong>
       <small>{methodDetails[key].subtitle}</small>
       <span className="moving-method-tag">{methodTag[key]}</span>
     </button>;
    })}
   </div>

   {isProfessional&&<div className="moving-packing-section">
    <div className="moving-detail-heading"><strong>Choose your packing arrangement</strong>
     <p>Pick how hands-on you want to be.</p></div>
    <div className="moving-packing-options" role="group" aria-label="Packing arrangement">
     <button type="button" className={'moving-packing-card'+(service==='self_pack'?' is-selected':'')}
      onClick={()=>onService('self_pack')} aria-pressed={service==='self_pack'}>
      <span className="moving-packing-icon"><Package size={20}/></span><strong>I'll pack, they transport</strong>
      <small>Container or trailer delivered and transported.</small>
     </button>
     <button type="button" className={'moving-packing-card'+(service==='packing_and_transport'?' is-selected':'')}
      onClick={()=>onService('packing_and_transport')} aria-pressed={service==='packing_and_transport'}>
      <span className="moving-packing-icon"><ShieldCheck size={20}/></span><strong>Pack and move it all</strong>
      <small>Hire professionals for the entire move.</small>
     </button>
    </div>
   </div>}

   <div className="moving-cost-showcase">
    <div className="moving-cost-copy">
     <div className="moving-cost-eyebrow"><Wallet size={16}/> MOVA COST GUIDE</div>
     <strong>{displayPrice||'Pricing depends on your details'}</strong>
     <p>{benchmark
      ? 'Published typical cross-country range for '+method.title.toLowerCase()+'. '+benchmark.note
      :service==='air'
       ?'Example: Delta publishes $45 for a first standard bag and $55 for a second on eligible US domestic tickets. Third bags, airfare and exceptions cost extra.'
       : 'Parcel rates depend on ZIP codes, weight and dimensions. A few boxes may cost much less to ship than an entire rental truck.'}</p>
     <a href={service==='air'?priceReferences.baggage.url:service==='parcel'?priceReferences.parcels.url:priceReferences.moving.url}
      target="_blank" rel="noopener noreferrer" className="moving-source-link">
      Source: {service==='air'?priceReferences.baggage.source:service==='parcel'?priceReferences.parcels.source:priceReferences.moving.source} (2026) <ArrowUpRight size={13}/>
     </a>
    </div>
    <div className="moving-cost-side">
     <span className="moving-cost-pill">{isBenchmarkRelevant?'Cross-country reference':'Not a live quote'}</span>
     <span className="moving-cost-side-title">{isBenchmarkRelevant?'Illustrative budget midpoint':'Exact quote needed'}</span>
     <strong>{isBenchmarkRelevant&&allowance!==null?fmt(allowance):'—'}</strong>
     <small>{isBenchmarkRelevant
      ?'MOVA can use this benchmark midpoint in Money unless you enter your own price.'
      :'We will not invent a route-specific provider price.'}</small>
    </div>
   </div>

   <div className="moving-providers-head"><div>
    <h3>Explore trusted starting points</h3>
    <p>Official company websites. Services may vary by city and availability.</p>
   </div><span className="moving-provider-count">{movingProviders[service].length} OPTIONS</span></div>
   <div className="moving-provider-grid">
    {movingProviders[service].map(p=><article className="moving-provider-card" key={p.name}>
     <div className="moving-provider-card-top">
      <span className="moving-provider-logo"><img src={'https://www.google.com/s2/favicons?domain='+p.domain+'&sz=64'} alt="" loading="lazy"/>
       <span aria-hidden="true">{p.name.slice(0,1)}</span></span>
      <span className="moving-provider-website">{p.domain}</span>
     </div>
     <strong>{p.name}</strong>
     <p>{p.included}</p>
     <small>{p.tip}</small>
     <a href={p.website} target="_blank" rel="noopener noreferrer" aria-label={'Visit '+p.name+' official website'}>
      Visit provider <ArrowUpRight size={15}/>
     </a>
    </article>)}
   </div>
   <p className="moving-provider-caveat"><Info size={15}/> Companies above are examples, not live search results or endorsements. The range is a <strong>method-wide reference</strong>, not a price from any company shown. Compare written quotes and included services.</p>

   <div className="moving-trip-details">
    <label className="moving-pickup-date"><span><CalendarDays size={16}/> Preferred pickup / shipping date</span>
     <input type="date" value={pickupDate} onChange={e=>onPickupDate(e.target.value)}/>
     <small>Optional. Confirm lead time, transit and delivery dates directly.</small>
    </label>
   </div>

   <details className="moving-downsize">
    <summary><HeartHandshake size={19}/><span><strong>Move less, spend less</strong>
     <small>Sell, donate or recycle locally before you pay to transport everything.</small></span></summary>
    <div className="moving-downsize-grid">
     <div><strong>Sell</strong><small>Find local resale options.</small>
      {hasOrigin&&<a href={cityQuery('sell used furniture')} target="_blank" rel="noopener noreferrer">Explore selling <ArrowUpRight size={13}/></a>}</div>
     <div><strong>Donate</strong><small>Check item acceptance and pickup.</small>
      {hasOrigin&&<a href={cityQuery('furniture clothes donation drop off pickup')} target="_blank" rel="noopener noreferrer">Find donation options <ArrowUpRight size={13}/></a>}</div>
     <div><strong>Recycle</strong><small>Check approved bulky-item programs.</small>
      {hasOrigin&&<a href={cityQuery('bulky item furniture recycling')} target="_blank" rel="noopener noreferrer">Find recycling options <ArrowUpRight size={13}/></a>}</div>
    </div>
    {!hasOrigin&&<small>Add your origin city in Edit plan to find local options.</small>}
   </details>

   <div className="moving-quote-entry">
    <div><strong>Have an actual quote? Add it here.</strong>
     <p>Your own moving price overrides any MOVA benchmark allowance in Money. Leave blank to use a planning assumption.</p></div>
    <label className="moving-price-entry">USD <input type="number" min="0" max="100000" step="1"
     value={movingQuote??''} placeholder="Your quote" aria-label="Your moving estimate in dollars"
     onChange={e=>{const v=e.target.value;onMovingQuote(v===''?null:Math.max(0,Math.min(100000,Number(v)||0)))}}/></label>
   </div>

   <div className="moving-search-actions">
    {service==='air'
     ?<button type="button" className="outline-btn" onClick={onFlights}>Check flights &amp; baggage <Plane size={15}/></button>
     :hasOrigin
      ?<a className="outline-btn" href={search} target="_blank" rel="noopener noreferrer">Compare more quotes <ArrowUpRight size={15}/></a>
      :<span className="soft-note">Add your departure city in Edit plan to search the full route.</span>}
    <button type="button" className="primary-btn" onClick={onContinue}>Explore rentals <ArrowRight size={16}/></button>
   </div>
  </div>
  <p className="moving-disclaimer"><Info size={15}/>
   {movingQuote===null?'Cost ranges are published category references or stated examples, not live quotes.':
    'Your '+fmt(movingQuote)+' is user-entered and not provider-verified.'}
   {' '}Real quotes require origin/destination addresses, dates, inventory, access, coverage and selected services.
  </p>
 </section>;
}
