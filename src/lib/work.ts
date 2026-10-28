/** Work arrangement is independent of the destination city and where the household lives. */
import type {Coord} from './types';
export type WorkMode='remote'|'workplace';
export function effectiveWorkMode(plan?:{workMode?:WorkMode}|null):WorkMode{
 return plan?.workMode==='remote'?'remote':'workplace';
}
export function workLocation<T extends Coord>(plan:{city:T;office?:T;workMode?:WorkMode}):T{
 return effectiveWorkMode(plan)==='workplace'&&plan.office?plan.office:plan.city;
}
/** For remote users the rent ranking considers affordability only, not distance to an office. */
export function rentalRank(price:number,high:number,distanceKm:number,mode:WorkMode):number{
 const affordability=Math.max(0,price-high)*.4;
 return affordability+(mode==='workplace'?distanceKm*27:0);
}
export function canCommute(plan?:{workMode?:WorkMode;office?:Coord}|null):boolean{
 return Boolean(plan&&effectiveWorkMode(plan)==='workplace'&&plan.office);
}
