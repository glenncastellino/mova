/** Wage income planning estimate for 2026, not payroll, filing or residency advice. */
export type FilingStatus='single'|'joint'|'head';
export type TaxInput={gross:number;state:string;filing:FilingStatus;ficaExempt?:boolean;monthlyDeductions?:number;stateAnnualOverride?:number|null};
export const TAX_YEAR=2026;
export const STATES:Record<string,string>={AL:'Alabama',AK:'Alaska',AZ:'Arizona',AR:'Arkansas',CA:'California',CO:'Colorado',CT:'Connecticut',DE:'Delaware',FL:'Florida',GA:'Georgia',HI:'Hawaii',ID:'Idaho',IL:'Illinois',IN:'Indiana',IA:'Iowa',KS:'Kansas',KY:'Kentucky',LA:'Louisiana',ME:'Maine',MD:'Maryland',MA:'Massachusetts',MI:'Michigan',MN:'Minnesota',MS:'Mississippi',MO:'Missouri',MT:'Montana',NE:'Nebraska',NV:'Nevada',NH:'New Hampshire',NJ:'New Jersey',NM:'New Mexico',NY:'New York',NC:'North Carolina',ND:'North Dakota',OH:'Ohio',OK:'Oklahoma',OR:'Oregon',PA:'Pennsylvania',RI:'Rhode Island',SC:'South Carolina',SD:'South Dakota',TN:'Tennessee',TX:'Texas',UT:'Utah',VT:'Vermont',VA:'Virginia',WA:'Washington',WV:'West Virginia',WI:'Wisconsin',WY:'Wyoming',DC:'District of Columbia'};
const FEDERAL:{[key in FilingStatus]:{deduction:number;brackets:Array<[number,number]>}}={
 single:{deduction:16100,brackets:[[12400,.1],[50400,.12],[105700,.22],[201775,.24],[256225,.32],[640600,.35],[Infinity,.37]]},
 joint:{deduction:32200,brackets:[[24800,.1],[100800,.12],[211400,.22],[403550,.24],[512450,.32],[768700,.35],[Infinity,.37]]},
 head:{deduction:24150,brackets:[[17700,.1],[67450,.12],[105700,.22],[201750,.24],[256200,.32],[640600,.35],[Infinity,.37]]}
};
const NO_WAGE_TAX=new Set(['AK','FL','NV','NH','SD','TN','TX','WA','WY']);
const validMoney=(x:number)=>Number.isFinite(x)&&x>=0;
export function bracketTax(taxable:number,brackets:Array<[number,number]>):number{
 let total=0,lower=0;for(const [upper,rate] of brackets){if(taxable<=lower)break;const next=Math.min(taxable,upper);total+=(next-lower)*rate;lower=next;}return total;
}
export function estimateTakehome2026(input:TaxInput){
 const gross=input.gross;
 if(!validMoney(gross)||gross>10_000_000||!FEDERAL[input.filing])throw Error('Annual salary or filing status is invalid.');
 const state=(input.state||'').trim().toUpperCase();
 const spec=FEDERAL[input.filing],federal=bracketTax(Math.max(0,gross-spec.deduction),spec.brackets);
 const payroll=input.ficaExempt?0:Math.min(gross,184500)*.062+gross*.0145+Math.max(0,gross-(input.filing==='joint'?250000:200000))*.009;
 // Arizona supports a 2.5% flat income-tax calculation; deductible amount here is a modeled federal-style standard deduction.
 // Jurisdiction-specific deductions, credits and local tax may vary and must be validated before real payroll guidance.
 const knownZero=NO_WAGE_TAX.has(state);
 const roughArizona=state==='AZ';
 const override=input.stateAnnualOverride;
 if(override!=null&&!validMoney(override))throw Error('State tax override must be zero or positive.');
 const stateTax=override!=null?override:knownZero?0:roughArizona?Math.max(0,gross-spec.deduction)*.025:null;
 const monthlyDeductions=Math.max(0,input.monthlyDeductions||0);
 if(!validMoney(monthlyDeductions)||monthlyDeductions>100000)throw Error('Invalid monthly deductions.');
 const netBeforeState=Math.max(0,(gross-federal-payroll)/12-monthlyDeductions);
 const monthlyNet=stateTax===null?null:Math.max(0,netBeforeState-stateTax/12);
 const warning=override!=null?'State tax is manually entered; other taxes and credits remain unverified.':knownZero?'No state tax on wage income; local/payroll rules can still apply.':roughArizona?'Arizona modeled at 2.5% of gross less estimated standard deduction; this is not a payroll calculation.':'State wage-income tax has not been modeled. Enter your expected annual state withholding or use the federal-only upper bound cautiously.';
 return {gross,federal,payroll,stateTax,monthlyDeductions,netBeforeState,monthlyNet,knownState:stateTax!==null,state,filing:input.filing,taxYear:TAX_YEAR,warning};
}
