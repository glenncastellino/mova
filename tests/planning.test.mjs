import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import test from 'node:test';
import path from 'node:path';
const require=createRequire(import.meta.url);
const ts=require('typescript');
const code=readFileSync(path.join(process.cwd(),'src/lib/planning.ts'),'utf8');
const js=ts.transpileModule(code,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
const out={exports:{}};new Function('module','exports','require',js)(out,out.exports,require);
const p=out.exports;

test('arrival gap automatically counts nights accurately',()=>{
  assert.equal(p.daysBetween('2026-11-10','2026-11-24'),14);
  assert.equal(p.daysBetween('2026-11-24','2026-11-10'),0);
  assert.equal(p.addDays('2026-11-30',7),'2026-12-07');
});
test('temporary bridge toggles predictably without inventing prices',()=>{
  const v=p.bridgeEstimate('2026-11-10','2026-11-24',true,130,true,120);
  assert.deepEqual(v,{nights:14,stay:1820,storage:120});
  assert.equal(p.bridgeEstimate('2026-11-10','2026-11-24',false,130,false,120).stay,0);
});
test('federal bracket and payroll planning estimate matches 2026 formula',()=>{
  assert.equal(p.federalEstimate2026(100_000),13170);
  assert.ok(Math.abs(p.monthlyNetEstimate(100_000)-(100_000-13170-7650)/12)<.01);
  assert.ok(p.monthlyNetEstimate(105_000)>p.monthlyNetEstimate(95_000));
});
test('rental choice directly updates move-in budget and monthly remaining',()=>{
  const base={salary:100_000,housingPct:.28,arrivalDate:'2026-11-10',leaseDate:'2026-11-10',showBridge:true,nightlyEstimate:130,showStorage:false,storageEstimate:120};
  const a=p.budgetModel({...base,rent:1800}),b=p.budgetModel({...base,rent:2100});
  assert.equal(a.remaining-b.remaining,300);
  assert.equal(b.upfront-a.upfront,600);
});
test('straight-line distance is geographic distance, never called actual commute',()=>{
  const km=p.haversine({lat:33.4484,lon:-112.074},{lat:33.4255,lon:-111.94});
  assert.ok(km>10&&km<15);
});
test('ranking responds to cost-versus-proximity preference',()=>{
  const cheapFarCost=p.scoreRental(1200,[1400,2200],24,'cost');
  const cheapFarCommute=p.scoreRental(1200,[1400,2200],24,'commute');
  assert.ok(cheapFarCost>cheapFarCommute);
});
