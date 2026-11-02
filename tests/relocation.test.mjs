import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import path from 'node:path';
const require=createRequire(import.meta.url);
const ts=require('typescript');
function load(file,localRequire){
  const source=readFileSync(path.join(process.cwd(),file),'utf8');
  const js=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
  const out={exports:{}};
  new Function('module','exports','require',js)(out,out.exports,localRequire||require);
  return out.exports;
}
const planning=load('src/lib/planning.ts');
const relocation=load('src/lib/relocation.ts',id=>id==='./planning'?planning:require(id));

test('one person and five-person family have different cost and room assumptions',()=>{
  const a=relocation.relocationCosts({salary:100000,rent:1800,household:{adults:1,children:0},arrival:'2026-11-20',lease:'2026-12-01',nightly:140,storage:false,storageMonthly:100});
  const family=relocation.relocationCosts({salary:100000,rent:1800,household:{adults:2,children:3},arrival:'2026-11-20',lease:'2026-12-01',nightly:140,storage:false,storageMonthly:100});
  assert.equal(a.nights,11);
  assert.equal(a.rooms,1);
  assert.equal(family.rooms,2);
  assert.equal(family.stay,2*a.stay);
  assert.ok(family.groceries>a.groceries);
});
test('next first of month is a scenario, not a factual lease start',()=>{
  const s=relocation.leaseModel('2026-11-20');
  assert.equal(s.nights,11);
  assert.equal(s.date,'2026-12-01');
  assert.equal(s.basis,'first-of-month-scenario');
  const immediate=relocation.leaseModel('2026-11-20',null,null,'immediate');
  assert.equal(immediate.nights,0);
  assert.equal(immediate.basis,'move-in-on-arrival-scenario');
  const supplied=relocation.leaseModel('2026-11-20','2026-11-24');
  assert.equal(supplied.date,'2026-11-24');
  assert.equal(supplied.nights,4);
  assert.equal(supplied.basis,'listing-reported');
});
test('early move-in comparison is arithmetic and does not claim quoted market prices',()=>{
  const v=relocation.compareEarlyKeys({nights:10,rent:1800,stay:1400,storage:100});
  assert.equal(v.prorated,Math.round(10*1800/30.44));
  assert.equal(v.bridge,1500);
  assert.equal(v.difference,v.bridge-v.prorated);
  assert.match(v.notice,/Illustrative/);
});
test('rent price exploration and bedroom suggestion adapt to households',()=>{
  const a=relocation.housingGuidance(100000,{adults:1,children:0});
  const b=relocation.housingGuidance(100000,{adults:2,children:3});
  assert.equal(a.low,b.low); // One salary, do not fabricate partner earnings.
  assert.ok(b.beds>a.beds);
});

test('suggested flight arrival allows a weekend settling buffer, without a fixed 7-night assumption',()=>{
 assert.equal(relocation.recommendArrival('2026-11-09','2026-11-01'),'2026-11-06'); // Mon -> Fri
 assert.equal(relocation.recommendArrival('2026-11-10','2026-11-01'),'2026-11-06'); // Tue -> Fri
 assert.equal(relocation.recommendArrival('2026-11-11','2026-11-01'),'2026-11-06'); // Wed -> Fri
 assert.equal(relocation.recommendArrival('2026-11-12','2026-11-01'),'2026-11-09'); // Thu -> Mon
 assert.equal(relocation.recommendArrival('2026-11-03','2026-11-02'),'2026-11-02'); // imminent -> today
});
