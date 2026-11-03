/* Public benchmarks and heuristics only. No live price/availability integration. */
export type MoveService = 'air'|'parcel'|'self_pack'|'packing_and_transport'|'transport_only';
export type MoveLoad = 'bags'|'boxes'|'studio'|'one_bed'|'two_bed'|'three_plus';

export const shipmentSizes: {key:MoveLoad;label:string;detail:string;symbol:string}[] = [
 {key:'bags',label:'2–3 checked bags',detail:'Clothes and essentials',symbol:'✈'},
 {key:'boxes',label:'Several boxes',detail:'No large furniture',symbol:'▣'},
 {key:'studio',label:'Studio / room',detail:'Some furniture',symbol:'◫'},
 {key:'one_bed',label:'1 bedroom',detail:'Full small apartment',symbol:'⌂'},
 {key:'two_bed',label:'2 bedrooms',detail:'Larger household',symbol:'⌂'},
 {key:'three_plus',label:'3+ bedrooms',detail:'Whole home',symbol:'⌂'}
];

export const methodDetails: Record<MoveService,{title:string;subtitle:string;costKey?:string}> = {
 air:{title:'Fly with checked bags',subtitle:'Best for clothes and essentials when you are flying anyway.'},
 parcel:{title:'Ship your boxes',subtitle:'Pay to ship individual boxes rather than rent a whole truck.'},
 transport_only:{title:'DIY truck rental',subtitle:'You load, drive and unload a one-way rental truck.'},
 self_pack:{title:'Container transport',subtitle:'You pack; a company transports your container or trailer.'},
 packing_and_transport:{title:'Full-service movers',subtitle:'Professional packing, loading, delivery and unloading.'}
};

export type MovingProvider = {name:string;domain:string;website:string;included:string;tip:string};
export const movingProviders: Record<MoveService,MovingProvider[]> = {
 air:[
  {name:'Delta Air Lines',domain:'delta.com',website:'https://www.delta.com/us/en/baggage/overview',included:'Domestic checked baggage rules',tip:'Published example: first bag $45, second $55 on eligible domestic tickets; airfare extra.'},
  {name:'American Airlines',domain:'aa.com',website:'https://www.aa.com/web/i18n/travel-info/baggage/checked-baggage-policy.html',included:'Baggage allowance and fees',tip:'Fees depend on fare and ticket date. Check the exact itinerary.'},
  {name:'United Airlines',domain:'united.com',website:'https://www.united.com/en/us/fly/baggage/checked-bags.html',included:'Checked bag pricing guide',tip:'Baggage charges vary by fare and itinerary.'}
 ],
 parcel:[
  {name:'USPS Ground Advantage',domain:'usps.com',website:'https://www.usps.com/ship/ground-advantage.htm',included:'Tracked shipping, weight/zone pricing',tip:'Measure and weigh each box; bulky boxes can be charged dimensional weight.'},
  {name:'UPS',domain:'ups.com',website:'https://www.ups.com/us/en/shipping/quote',included:'Shipping rate calculator',tip:'Compare box size, weight and delivery speed.'},
  {name:'FedEx',domain:'fedex.com',website:'https://www.fedex.com/en-us/online/rating.html',included:'Estimate parcel shipping rates',tip:'Compare Ground services before booking a truck.'}
 ],
 self_pack:[
  {name:'U-Pack',domain:'upack.com',website:'https://www.upack.com/',included:'You load a ReloCube or trailer; company drives',tip:'Ask about loading windows, service area and storage.'},
  {name:'U-Box by U-Haul',domain:'uhaul.com',website:'https://www.uhaul.com/UBox/',included:'Portable container transport; storage may be available',tip:'Compare number of boxes, delivery, and storage fees.'},
  {name:'PODS',domain:'pods.com',website:'https://www.pods.com/',included:'Portable containers and optional storage',tip:'Request a date and location-specific quote.'}
 ],
 packing_and_transport:[
  {name:'Mayflower',domain:'mayflower.com',website:'https://www.mayflower.com/moving-services/long-distance-movers',included:'Long-distance moving and optional packing',tip:'Check packing, protection, storage and delivery window in the quote.'},
  {name:'United Van Lines',domain:'unitedvanlines.com',website:'https://www.unitedvanlines.com/',included:'Interstate moving and packing services',tip:'Ask for a written itemized estimate.'},
  {name:'Allied Van Lines',domain:'allied.com',website:'https://www.allied.com/',included:'Full-service moving and optional extras',tip:'Verify included packing, loading, unloading and coverage.'}
 ],
 transport_only:[
  {name:'U-Haul',domain:'uhaul.com',website:'https://www.uhaul.com/MovingTruckSizes/',included:'One-way truck rental choices',tip:'Add fuel, tolls, protection and lodging to your calculation.'},
  {name:'Penske',domain:'pensketruckrental.com',website:'https://www.pensketruckrental.com/',included:'One-way rental trucks',tip:'Compare included mileage, vehicle size and fees.'},
  {name:'Budget Truck',domain:'budgettruck.com',website:'https://www.budgettruck.com/',included:'One-way moving truck rentals',tip:'Confirm mileage and availability before you book.'}
 ]
};

export const priceReferences = {
 moving:{label:'2026 published cross-country category benchmarks',source:'moveBuddha',asOf:'2026',url:'https://www.movebuddha.com/blog/the-cheapest-ways-to-move-cross-country/'},
 baggage:{label:'Published domestic bag fee example',source:'Delta Air Lines',asOf:'2026',url:'https://www.delta.com/us/en/baggage/overview'},
 parcels:{label:'Charges by weight, zone and size; exact rate required',source:'USPS',asOf:'2026',url:'https://faq.usps.com/articles/Knowledge/USPS-Ground-Advantage'}
} as const;

/* Published MOVE TYPE benchmarks, not quotes for individual providers, dates or addresses. */
export const costBenchmarks: Partial<Record<MoveService,{low:number;high:number;note:string}>> = {
 transport_only:{low:1785,high:3493,note:'Truck rental, before route-specific extras such as fuel or lodging.'},
 self_pack:{low:2843,high:5136,note:'Moving-container category; service and storage costs vary.'},
 packing_and_transport:{low:5032,high:7803,note:'Full-service mover category; large homes can cost substantially more.'}
};

export function approximateSeparationKm(
 origin?:{lat:number;lon:number}|null,destination?:{lat:number;lon:number}|null
):number|null{
 if(!origin||!destination||![origin.lat,origin.lon,destination.lat,destination.lon].every(Number.isFinite))return null;
 const rad=Math.PI/180;const dLat=(destination.lat-origin.lat)*rad;
 const dLon=(destination.lon-origin.lon)*rad;
 const v=Math.sin(dLat/2)**2+Math.cos(origin.lat*rad)*Math.cos(destination.lat*rad)*Math.sin(dLon/2)**2;
 return 6371*2*Math.asin(Math.min(1,Math.sqrt(v)));
}
export function recommendedMethod(load:MoveLoad|''):MoveService{
 if(load==='bags')return 'air';
 if(load==='boxes')return 'transport_only';
 if(load==='studio'||load==='one_bed')return 'self_pack';
 return 'packing_and_transport';
}
export function recommendationReason(load:MoveLoad|'',distanceKm:number|null):string{
 if(load==='bags')return 'If you already plan to fly, taking checked bags avoids paying for a moving truck. Compare airline bag fees, including the third bag.';
 if(load==='boxes')return distanceKm!==null&&distanceKm>800
  ?'A rental truck offers control, but for a long journey and only boxes, compare parcel shipping first — it may cost far less than driving a truck.'
  :'A small DIY rental keeps you in control. Compare the total with parcel shipping before booking.';
 if(load==='studio'||load==='one_bed')return 'Self-packed containers can transport furniture without a long truck drive. Compare delivery windows and temporary storage.';
 if(load==='two_bed'||load==='three_plus')return 'A bigger move may justify a full-service team. Compare this against containers and DIY to decide if the convenience is worth the premium.';
 return 'Start with how much you are taking, then MOVA will suggest where to begin.';
}
/* Only reuse reference midpoints for a sizable, cross-country household move.
   Air, parcels, bags, boxes and short trips are intentionally not assigned invented costs. */
export function movaPlanningAllowance(service:MoveService,load:MoveLoad|'',distanceKm:number|null):number|null{
 if(distanceKm===null||distanceKm<1500||!['studio','one_bed','two_bed','three_plus'].includes(load))return null;
 const b=costBenchmarks[service];return b?Math.round(((b.low+b.high)/2)/50)*50:null;
}
