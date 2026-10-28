/** Explain which advice inputs are real observations versus assumptions. */
export type EvidenceItem={name:string;value:string;source:string;confidence:'verified-input'|'provider-reported'|'assumption'};
export type AdviceFacts={city?:string;rent?:number;rentSource?:string;monthlyNet?:number;bridgeNights?:number;selectedAddress?:string;workMode?:string;commuteMinutes?:number|null};
export function evidenceForAdvice(f:AdviceFacts):EvidenceItem[]{
 const v:EvidenceItem[]=[];
 if(f.city)v.push({name:'Destination',value:f.city,source:'Your entered plan',confidence:'verified-input'});
 if(Number.isFinite(f.rent)&&f.rent!>0)v.push({name:'Monthly rent',value:'$'+Math.round(f.rent!).toLocaleString('en-US'),source:f.rentSource||'Illustrative rent estimate',confidence:f.rentSource==='RentCast'?'provider-reported':f.selectedAddress?'verified-input':'assumption'});
 if(Number.isFinite(f.monthlyNet)&&f.monthlyNet!>0)v.push({name:'Net income/month',value:'$'+Math.round(f.monthlyNet!).toLocaleString('en-US'),source:'2026 tax model / your selected assumptions',confidence:'assumption'});
 if(Number.isFinite(f.bridgeNights))v.push({name:'Move-in gap',value:Math.round(f.bridgeNights!)+' nights',source:'Selected arrival and lease scenario',confidence:'assumption'});
 if(f.workMode==='remote')v.push({name:'Work arrangement',value:'Remote',source:'Your selection; office commute excluded',confidence:'verified-input'});
 else if(f.commuteMinutes!=null&&Number.isFinite(f.commuteMinutes))v.push({name:'Measured commute',value:Math.round(f.commuteMinutes)+' minutes',source:'Routes provider result',confidence:'provider-reported'});
 return v;
}
