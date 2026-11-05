/** Explicit user-selected bedroom filter. A listing with unknown beds is not
 * silently claimed to match an exact size. Four-plus is a minimum. */
export const BEDROOM_CHOICES=[
 {key:'studio',label:'Studio'},
 {key:'1',label:'1 bed'},
 {key:'2',label:'2 beds'},
 {key:'3',label:'3 beds'},
 {key:'4plus',label:'Other · 4+ beds'}
] as const;
export type BedroomChoice=typeof BEDROOM_CHOICES[number]['key'];
export function validBedroomChoice(value:unknown):value is BedroomChoice{
 return BEDROOM_CHOICES.some(o=>o.key===value);
}
export function suggestedBedroomChoice(beds:number):BedroomChoice{
 if(!Number.isFinite(beds))return '1';
 return beds>=4?'4plus':beds<=1?'1':String(Math.floor(beds)) as BedroomChoice;
}
export function minBedrooms(choice:BedroomChoice):number{
 return choice==='studio'?0:choice==='4plus'?4:Number(choice);
}
export function bedroomIsMatch(reported:number|null|undefined,choice:BedroomChoice):boolean{
 if(reported==null||!Number.isInteger(reported))return false;
 const min=minBedrooms(choice);
 return choice==='4plus'?reported>=4:reported===min;
}
export function bedroomMode(choice:BedroomChoice):'exact'|'minimum'{
 return choice==='4plus'?'minimum':'exact';
}
export function bedroomLabel(beds:number|null|undefined):string{
 return beds==null?'Bedrooms unreported':beds===0?'Studio':beds===1?'1 bed':beds+' beds';
}
