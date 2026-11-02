/** Pure relocation math and transparent scenario assumptions. No source represents market quotes. */
import {addDays,daysBetween,monthlyNetEstimate,round} from './planning';
export type Household={adults:number;children:number};
export function groupSize(h:Household){return Math.max(1,h.adults)+Math.max(0,h.children)}
export function roomCount(h:Household){return Math.max(1,Math.ceil(groupSize(h)/4))}
/** Only a starting point. Individual bedrooms/occupancy preferences differ widely. */
export function bedroomsSuggested(h:Household){
 const a=Math.max(1,h.adults),c=Math.max(0,h.children);
 return Math.max(1,Math.ceil(a/2)+Math.ceil(c/2));
}
export function nextFirstOfMonth(iso:string):string{
 const d=new Date(`${iso}T12:00:00Z`);
 if(Number.isNaN(d.getTime()))return iso;
 if(d.getUTCDate()===1)return iso;
 d.setUTCMonth(d.getUTCMonth()+1,1);
 return d.toISOString().slice(0,10);
}
/** Allow settling time: the previous Friday for Mon–Wed job starts, otherwise 3 days before. */
export function recommendArrival(jobStart:string,today=new Date().toISOString().slice(0,10)){
 const d=new Date(jobStart+'T12:00:00Z');
 if(Number.isNaN(d.getTime()))return jobStart;
 const weekday=d.getUTCDay(); // Mon=1, Tue=2, Wed=3
 const lead=weekday>=1&&weekday<=3?weekday+2:3;
 const suggested=addDays(jobStart,-lead);
 return suggested<today?today:suggested;
}
export type LeaseModel = {date:string;basis:'listing-reported'|'user-chosen'|'first-of-month-scenario'|'move-in-on-arrival-scenario';nights:number};
export function leaseModel(arrival:string,available?:string|null,chosen?:string|null,scenario:'first-of-month'|'immediate'='first-of-month'):LeaseModel{
 const date=chosen||available||(scenario==='immediate'?arrival:nextFirstOfMonth(arrival));
 return {date,basis:chosen?'user-chosen':available?'listing-reported':scenario==='immediate'?'move-in-on-arrival-scenario':'first-of-month-scenario',nights:daysBetween(arrival,date)};
}
export function housingGuidance(salary:number,h:Household,monthlyNet?:number){
 // Net estimate is a single US filer model and is intentionally not changed by marital status or household members.
 const net=monthlyNet!==undefined&&Number.isFinite(monthlyNet)?Math.max(0,monthlyNet):monthlyNetEstimate(salary);
 return {net,low:round((net*.23)/25)*25,high:round((net*.34)/25)*25,beds:bedroomsSuggested(h)};
}
export function relocationCosts(args:{salary:number;rent:number;household:Household;arrival:string;lease:string;nightly:number;storage:boolean;storageMonthly:number;movingAllowance?:number;netMonthly?:number}){
 const people=groupSize(args.household),rooms=roomCount(args.household),net=args.netMonthly!==undefined&&Number.isFinite(args.netMonthly)?Math.max(0,args.netMonthly):monthlyNetEstimate(args.salary);
 const nights=daysBetween(args.arrival,args.lease);
 const stay=round(nights*Math.max(0,args.nightly)*rooms);
 const storage= args.storage && nights>0 ? Math.ceil(nights/30)*Math.max(0,args.storageMonthly) : 0;
 // Household-relative placeholders, never actual city costs/quotes; adults vs children modeled separately.
 const groceries=280+Math.max(0,args.household.adults-1)*165+args.household.children*125;
 const utilities=155+Math.max(0,people-1)*27;
 const localTravel=180+Math.max(0,args.household.adults-1)*95;
 const other=240+Math.max(0,people-1)*85;
 const expenses=args.rent+groceries+utilities+localTravel+other;
 const baseMove=args.movingAllowance??(650+Math.max(0,people-1)*140);
 return {nights,rooms,stay,storage,net,groceries,utilities,localTravel,other,expenses,left:net-expenses,upfront:args.rent*2+stay+storage+baseMove,moving:baseMove,people};
}

/** Compare a *hypothetical* prorated early lease against staying away, not a market quote. */
export function compareEarlyKeys(args:{nights:number;rent:number;stay:number;storage:number}){
 const nights=Math.max(0,Math.floor(args.nights));
 const prorated=Math.round(nights*Math.max(0,args.rent)/30.44);
 const bridge=Math.round(Math.max(0,args.stay)+Math.max(0,args.storage));
 return {prorated,bridge,difference:bridge-prorated,nights,
  notice:'Illustrative pro-ration only. The lease may charge full months or disallow early keys; availability, taxes and lodging prices are not verified.'};
}
