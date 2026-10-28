import {NextRequest,NextResponse} from 'next/server';
import {clamp} from '@/lib/planning';
import {evidenceForAdvice} from '@/lib/advice-evidence';
export const runtime='nodejs';
type Input={city?:string;workMode?:'remote'|'workplace';workplace?:string;salary?:number;people?:number;adults?:number;children?:number;rent?:number;rentSource?:string;monthlyNet?:number;remaining?:number;bridgeNights?:number;bridgeBasis?:string;stayCost?:number;rooms?:number;selectedAddress?:string;bedrooms?:number|null;commuteMinutes?:number|null;nearby?:Record<string,number>;question?:string};
const compact=(n:unknown)=>Number.isFinite(Number(n))?Math.round(Number(n)):0;
function fallback(x:Input){
 const suggestions:string[]=[];
 const net=compact(x.monthlyNet),rent=compact(x.rent),rem=compact(x.remaining),nights=compact(x.bridgeNights),people=compact(x.people);
 if(!x.selectedAddress)suggestions.push('Choose a real listing before treating housing costs as a concrete plan. The rent shown is a salary-based exploration estimate.');
 if(nights>0)suggestions.push(`Your modeled lease scenario begins ${nights} night${nights===1?'':'s'} after arrival. Compare immediate move-in listings against furnished stays before booking; no live availability or rate is confirmed.`);
 else suggestions.push('In the immediate move-in scenario, temporary stay is zero. That is a scenario, not evidence a lease is available on arrival.');
 if(rent>0&&net>0&&rent/net>.35)suggestions.push('Housing consumes more than 35% of estimated take-home pay before utilities. Consider reducing rent or stress-testing deposits and bills.');
 else if(net>0)suggestions.push('Review the upfront-cash figure as well as monthly rent: deposits, temporary nights and moving costs can create a large cash crunch before the first paycheck.');
 if(people>2)suggestions.push('For a family or group, verify occupancy limits, bedroom layout, school/childcare access and whether temporary lodging requires more than one room.');
 if(rem<0)suggestions.push('Modeled expenses exceed this single-income take-home estimate. Recheck income assumptions, housing costs and household spending before proceeding.');
 if(x.workMode!=='remote'&&!x.commuteMinutes)suggestions.push('The home-to-work route has not been measured. Do not confuse map distance with peak-hour travel time.');
 const q=(x.question||'').toLowerCase();
 if(/safety|crime/.test(q))suggestions.unshift('Do not infer safety from a model or a neighborhood label. Review the local police open-data portal, time of day, and an in-person visit before judging a block.');
 if(/hotel|temporary|stay/.test(q))suggestions.unshift('Short-stay pricing shown here is a what-if assumption multiplied by nights and rooms. Contact each provider for actual dates, party occupancy and total taxes/fees.');
 return {evidence:evidenceForAdvice(x),confidence:'based on model assumptions, verify before relying on advice',mode:'rules' as const,summary:`Move plan for ${x.city||'your destination'} · ${people||1} traveler${people===1?'':'s'}. Here are checks based on your actual inputs and labeled estimates.`,insights:suggestions.slice(0,5),questions:['Which move-in date can the landlord confirm in writing?','What is the total due at signing, including all mandatory fees?',x.workMode==='remote'?'Which home or neighborhood best supports your remote-work needs?':'How long is the actual commute at work start time?']};
}
export async function POST(req:NextRequest){
 try{
  const raw=await req.json() as Input;
  const remote=raw.workMode==='remote';
  const x:Input={city:String(raw.city||'').slice(0,120),workMode:remote?'remote':'workplace',workplace:remote?'':String(raw.workplace||'').slice(0,150),salary:compact(raw.salary),people:clamp(compact(raw.people),1,15),adults:clamp(compact(raw.adults),1,15),children:clamp(compact(raw.children),0,14),rent:compact(raw.rent),rentSource:String(raw.rentSource||'').slice(0,80),monthlyNet:compact(raw.monthlyNet),remaining:compact(raw.remaining),bridgeNights:clamp(compact(raw.bridgeNights),0,365),bridgeBasis:String(raw.bridgeBasis||'').slice(0,80),stayCost:compact(raw.stayCost),rooms:clamp(compact(raw.rooms),1,10),selectedAddress:String(raw.selectedAddress||'').slice(0,180),bedrooms:raw.bedrooms,commuteMinutes:remote?null:raw.commuteMinutes==null?null:compact(raw.commuteMinutes),nearby:raw.nearby,question:String(raw.question||'').slice(0,350)};
  const backup=fallback(x);
  if(!process.env.OPENROUTER_API_KEY&&!process.env.OLLAMA_MODEL)return NextResponse.json(backup);
  const controller=new AbortController();const timer=setTimeout(()=>controller.abort(),21000);
  try{
   const system='You are Mova, a rigorous relocation planning assistant. Use ONLY the provided JSON facts, explicitly separate scenario estimates from verified rental data, and never invent listings, crime rates, prices, availability, schools, routes or regulations. Never infer that a city only has first-of-month leases: this is a what-if scenario. The net-pay estimate comes from a user-selected 2026 tax model, not a payroll record. When data is not sourced, clearly say so. If workMode is remote, no office commute exists: do not invent travel times, workplace proximity priorities or commute advice. You may offer logical tradeoffs and next steps, not legal/financial guarantees. Return a short JSON object with summary (<=40 words), insights (3-5 actionable strings), questions (2-3 strings). Answer the user question if present. Avoid generic praise.';
   const messages=[{role:'system',content:system},{role:'user',content:JSON.stringify(x)}];
   let r:Response;
   if(process.env.OPENROUTER_API_KEY){r=await fetch('https://openrouter.ai/api/v1/chat/completions',{method:'POST',headers:{'Authorization':`Bearer ${process.env.OPENROUTER_API_KEY}`,'Content-Type':'application/json','X-Title':'Mova'},body:JSON.stringify({model:process.env.OPENROUTER_MODEL||'openrouter/free',messages,temperature:.25,max_tokens:900}),signal:controller.signal,cache:'no-store'})}
   else{r=await fetch('http://127.0.0.1:11434/api/chat',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({model:process.env.OLLAMA_MODEL,messages,stream:false,format:'json',options:{temperature:.25}}),signal:controller.signal,cache:'no-store'})}
   if(!r.ok)throw new Error('AI provider unavailable');
   const res=await r.json() as {choices?:Array<{message?:{content?:string}}>;message?:{content?:string}};
   const text=String(res.choices?.[0]?.message?.content||res.message?.content||'');
   const clean=text.replace(/^```(?:json)?\s*/i,'').replace(/\s*```$/,'').trim();
   const parsed=JSON.parse(clean) as {summary?:unknown;insights?:unknown;questions?:unknown};
   if(typeof parsed.summary!=='string'||!Array.isArray(parsed.insights))throw new Error('Invalid AI format');
   return NextResponse.json({evidence:evidenceForAdvice(x),confidence:'AI reasoning is not independently verified; check each source',mode:'ai',summary:parsed.summary.slice(0,400),insights:parsed.insights.filter((v):v is string=>typeof v==='string').slice(0,6).map(v=>v.slice(0,400)),questions:Array.isArray(parsed.questions)?parsed.questions.filter((v):v is string=>typeof v==='string').slice(0,4).map(v=>v.slice(0,300)):backup.questions});
  }catch{return NextResponse.json({...backup,notice:'AI service did not respond; showing transparent rules-based guidance.'})}
  finally{clearTimeout(timer)}
 }catch{return NextResponse.json({error:'Invalid planning data'}, {status:400})}
}
