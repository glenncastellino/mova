/** Pure, deterministic planning math. Financial amounts are planning estimates, not payroll or tax advice. */
export const round = (n:number) => Math.round(n);
export const clamp = (n:number, a:number, b:number) => Math.max(a,Math.min(b,n));
export const currency = (n:number) => new Intl.NumberFormat("en-US",{style:"currency",currency:"USD",maximumFractionDigits:0}).format(Math.round(n));
export const shortDate = (s:string) => {
  const d=new Date(`${s}T12:00:00Z`);
  return Number.isNaN(+d)?"—":d.toLocaleDateString("en-US",{month:"short",day:"numeric",timeZone:"UTC"});
};
export function daysBetween(from:string,to:string):number {
  const a=Date.parse(`${from}T12:00:00Z`), b=Date.parse(`${to}T12:00:00Z`);
  return Number.isFinite(a)&&Number.isFinite(b)?Math.max(0,Math.round((b-a)/86_400_000)):0;
}
export function addDays(iso:string, count:number):string {
  const d=new Date(`${iso}T12:00:00Z`);
  if(!Number.isFinite(+d)) return iso;
  d.setUTCDate(d.getUTCDate()+count);
  return d.toISOString().slice(0,10);
}
// 2026 single-filer federal bracket thresholds (IRS), excludes credits/AMT, state/local taxes, retirement, health insurance.
const brackets:[[number,number],...Array<[number,number]>] = [[12_400,.10],[50_400,.12],[105_700,.22],[201_775,.24],[256_225,.32],[640_600,.35],[Infinity,.37]];
export function federalEstimate2026(gross:number):number {
  let taxable=Math.max(0,gross-16_100),lower=0,total=0;
  for(const [cap,rate] of brackets){ const next=Math.min(taxable,cap); if(next>lower)total+=(next-lower)*rate; lower=next; if(taxable<=cap)break; }
  return total;
}
/** Rough paycheck estimate, 2026 single filer, federal income tax + FICA only. */
export function monthlyNetEstimate(gross:number):number {
  const salary=clamp(gross||0,0,10_000_000);
  const ss=Math.min(salary,184_500)*.062; // SSA 2026 SS wage cap; Medicare base payroll tax
  const medicare=salary*.0145+Math.max(0,salary-200_000)*.009;
  return Math.max(0,(salary-federalEstimate2026(salary)-ss-medicare)/12);
}
/** Shows housing range without demanding a budget from the user. Uses net FEDERAL-only estimate; actual net can be lower. */
export function housingRange(gross:number):[number,number] {
  const net=monthlyNetEstimate(gross);
  return [round(net*.23/25)*25,round(net*.33/25)*25];
}
export function haversine(a:{lat:number;lon:number},b:{lat:number;lon:number}):number{
  const R=6371,toRad=Math.PI/180,dLat=(b.lat-a.lat)*toRad,dLon=(b.lon-a.lon)*toRad;
  const s=Math.sin(dLat/2)**2+Math.cos(a.lat*toRad)*Math.cos(b.lat*toRad)*Math.sin(dLon/2)**2;
  return R*2*Math.asin(Math.min(1,Math.sqrt(s)));
}
export function bridgeEstimate(arrivalDate:string,leaseDate:string,show:boolean,nightly:number,storage:boolean,storageMonthly:number){
  const nights=daysBetween(arrivalDate,leaseDate);
  return {nights,stay:show?nights*nightly:0,storage:storage&&nights?Math.ceil(nights/30)*storageMonthly:0};
}
export function budgetModel(opts:{salary:number;rent:number;housingPct:number;arrivalDate:string;leaseDate:string;showBridge:boolean;nightlyEstimate:number;showStorage:boolean;storageEstimate:number}){
  const net=monthlyNetEstimate(opts.salary),rent=opts.rent;
  // Illustrative only; user can edit in UI. Not based on local market quotations.
  const utilities=190,food=400,transport=280,other=340;
  const essentials=rent+utilities+food+transport+other;
  const bridge=bridgeEstimate(opts.arrivalDate,opts.leaseDate,opts.showBridge,opts.nightlyEstimate,opts.showStorage,opts.storageEstimate);
  const upfront=rent*2+750+bridge.stay+bridge.storage; // 1x security deposit, 1x first month, $750 moving setup; assumptions.
  return {net,rent,utilities,food,transport,other,essentials,remaining:net-essentials,upfront,bridge,housingTarget:net*opts.housingPct};
}
export function scoreRental(rent:number,range:[number,number],distanceKm:number,priority:"balanced"|"cost"|"commute"){
  const [lo,hi]=range;
  const priceMetric=clamp(1-Math.max(0,rent-lo)/Math.max(500,hi-lo+700),0,1);
  const commuteMetric=clamp(1-distanceKm/30,0,1);
  const weights=priority==="cost"?[.75,.25]:priority==="commute"?[.3,.7]:[.55,.45];
  return Math.round((weights[0]*priceMetric+weights[1]*commuteMetric)*100);
}
