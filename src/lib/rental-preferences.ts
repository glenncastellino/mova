/** Preference capture only. No recommendation score or ML prediction is produced yet. */
export const RENTAL_CRITERIA=[
 {key:'rent',label:'Monthly rent',detail:'Price relative to your budget and local rentals'},
 {key:'safety',label:'Safety & peace of mind',detail:'Future location-level evidence, not a guessed score'},
 {key:'commute',label:'Work commute',detail:'Actual travel times when relevant'},
 {key:'transit',label:'Public transport',detail:'Access to trains, buses and connections'},
 {key:'grocery',label:'Groceries',detail:'Useful stores within reach'},
 {key:'healthcare',label:'Hospitals & healthcare',detail:'Hospitals, clinics and pharmacies'},
 {key:'food',label:'Restaurants & food',detail:'Everyday food and dining options'},
 {key:'nightlife',label:'Nightlife & social life',detail:'Evening activities and social spots'},
 {key:'pets',label:'Pet friendliness',detail:'Rental policies and nearby pet amenities'},
 {key:'parks',label:'Parks & outdoors',detail:'Green areas and recreation'},
 {key:'schools',label:'Schools & childcare',detail:'Nearby education and care'},
 {key:'fitness',label:'Gyms & fitness',detail:'Fitness studios and recreation'},
 {key:'quiet',label:'Quiet neighborhood',detail:'Future evidence on noise, not invented ratings'},
 {key:'space',label:'Home space & layout',detail:'Bedrooms, floor area and usability'},
] as const;
export type RentalCriterion=typeof RENTAL_CRITERIA[number]['key'];
export type Importance=1|2|3|4|5;
export type RankedPreference={key:RentalCriterion;importance:Importance};
export type RentTier='budget'|'mid_market'|'above_average'|'premium';
export const RENT_TIERS=[
 {key:'budget',label:'Budget-friendly'},
 {key:'mid_market',label:'Moderate / mid-market'},
 {key:'above_average',label:'Above-average'},
 {key:'premium',label:'Premium / luxury'},
] as const;
export function normalizePreferences(value:unknown):RankedPreference[]{
 if(!Array.isArray(value))return [];
 const allowed=new Set<string>(RENTAL_CRITERIA.map(c=>c.key));const used=new Set<string>();
 const output:RankedPreference[]=[];
 for(const item of value){
  if(!item||typeof item!=='object')continue;
  const x=item as {key?:unknown;importance?:unknown};
  if(typeof x.key!=='string'||!allowed.has(x.key)||used.has(x.key))continue;
  if(typeof x.importance!=='number'||!Number.isInteger(x.importance)||x.importance<1||x.importance>5)continue;
  output.push({key:x.key as RentalCriterion,importance:Number(x.importance) as Importance});used.add(x.key);
  if(output.length===5)break;
 }
 return output;
}
export function validRentTier(value:unknown):value is RentTier{
 return typeof value==='string'&&RENT_TIERS.some(t=>t.key===value);
}

/** Make click order the only priority rank: first selection is #1, up to five. */
export function toggleRankedPreference(current:RankedPreference[],key:RentalCriterion):RankedPreference[]{
 const keys=current.map(x=>x.key),selected=keys.includes(key);
 if(!selected&&keys.length>=5)return current;
 const next=selected?keys.filter(x=>x!==key):[...keys,key];
 return next.map((k,i)=>({key:k,importance:(5-i) as Importance}));
}
