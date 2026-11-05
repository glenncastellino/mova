/** 
 * Preference capture, not an ML score. Rent style is intentionally separate from ranks.
 * Google Places categories are mapped to each criterion; searches occur only after
 * the user presses Find My Mova and are transient (not used to train a model).
 */
import type {PlaceSearchKind} from './places-taxonomy';
export const RENTAL_CRITERIA=[
 {key:'commute',label:'Work commute',detail:'Travel time to your workplace (Google Routes)',source:'google_routes',placeKind:null},
 {key:'transit',label:'Public transport',detail:'Nearby bus, train and transit stations',source:'google_places',placeKind:'transit'},
 {key:'shopping',label:'Shopping & malls',detail:'Shopping malls and retail centers',source:'google_places',placeKind:'shopping'},
 {key:'grocery',label:'Groceries',detail:'Supermarkets and grocery stores',source:'google_places',placeKind:'grocery'},
 {key:'healthcare',label:'Healthcare',detail:'Hospitals, clinics and pharmacies',source:'google_places',placeKind:'healthcare'},
 {key:'food',label:'Restaurants & cafés',detail:'Restaurants and coffee shops',source:'google_places',placeKind:'food'},
 {key:'nightlife',label:'Nightlife & entertainment',detail:'Bars, nightclubs and cinemas',source:'google_places',placeKind:'nightlife'},
 {key:'parks',label:'Parks & outdoors',detail:'Parks, dog parks and green spaces',source:'google_places',placeKind:'parks'},
 {key:'schools',label:'Schools & childcare',detail:'Schools, preschools and childcare',source:'google_places',placeKind:'schools'},
 {key:'fitness',label:'Gyms & fitness',detail:'Gyms and fitness centers',source:'google_places',placeKind:'fitness'},
 {key:'community',label:'Community & libraries',detail:'Libraries and community centers',source:'google_places',placeKind:'community'},
 {key:'pet_services',label:'Pet services',detail:'Veterinary clinics, pet stores and dog parks; not landlord pet policy',source:'google_places',placeKind:'pet_services'}
] as const satisfies ReadonlyArray<{key:string;label:string;detail:string;source:'google_places'|'google_routes';placeKind:PlaceSearchKind|null}>;
export type RentalCriterion=typeof RENTAL_CRITERIA[number]['key'];
export type Importance=1|2|3|4|5;
export type RankedPreference={key:RentalCriterion;importance:Importance};
export type RentTier='budget'|'mid_market'|'above_average'|'premium';
export const RENT_TIERS=[
 {key:'budget',label:'Budget-friendly'},
 {key:'mid_market',label:'Balanced price'},
 {key:'above_average',label:'Above-average'},
 {key:'premium',label:'Luxury'},
] as const;
const allowed=new Set<string>(RENTAL_CRITERIA.map(x=>x.key));
/** Migrates v0.12 preferences: removes legacy rankable rent and criteria
 * that cannot honestly be inferred from Places (quiet, safety, layout, landlord pet policy).
 * Retains the original click order and compacts ranks. */
export function normalizePreferences(value:unknown):RankedPreference[]{
 if(!Array.isArray(value))return [];
 const used=new Set<string>(); const keys:RentalCriterion[]=[];
 for(const item of value){
  if(!item||typeof item!=='object')continue;
  const x=item as {key?:unknown;importance?:unknown};
  if(typeof x.key!=='string'||!allowed.has(x.key)||used.has(x.key))continue;
  if(typeof x.importance!=='number'||!Number.isInteger(x.importance)||x.importance<1||x.importance>5)continue;
  used.add(x.key);keys.push(x.key as RentalCriterion);
  if(keys.length===5)break;
 }
 return keys.map((key,i)=>({key,importance:(5-i) as Importance}));
}
export function validRentTier(value:unknown):value is RentTier{
 return typeof value==='string'&&RENT_TIERS.some(t=>t.key===value);
}
/** First click is rank 1, fifth click is rank 5, remove compacts the order. */
export function toggleRankedPreference(current:RankedPreference[],key:RentalCriterion):RankedPreference[]{
 if(!allowed.has(key))return current;
 const keys=current.map(x=>x.key),selected=keys.includes(key);
 if(!selected&&keys.length>=5)return current;
 const next=selected?keys.filter(x=>x!==key):[...keys,key];
 return next.map((k,i)=>({key:k,importance:(5-i) as Importance}));
}
