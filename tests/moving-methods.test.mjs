import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';

const ui=readFileSync('src/components/MovingPlanner.tsx','utf8');
const css=readFileSync('src/app/globals.css','utf8');
const planner=readFileSync('src/components/Planner.tsx','utf8');
const helper=readFileSync('src/lib/moving-guidance.ts','utf8');
const compiled=ts.transpileModule(helper,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
const mod={exports:{}};
new Function('module','exports',compiled)(mod,mod.exports);
const guidance=mod.exports;

test('route travels only forward and a little faster, with reduced-motion support',()=>{
 assert.match(ui,/moving-route-endpoints/);
 assert.match(ui,/moving-route-truck/);
 assert.match(ui,/\{departure\}/);
 assert.match(ui,/\{arrival\}/);
 assert.match(css,/animation:mova-truck-one-way 6s linear infinite/);
 const frames=css.match(/@keyframes mova-truck-one-way\{([\s\S]*?)\n\}/)?.[1]||'';
 assert.match(frames,/72%,87%\{left:calc\(100% - 48px\)/);
 assert.match(frames,/92%\{left:calc\(100% - 48px\);opacity:0\}/);
 assert.match(frames,/93%,100%\{left:9px;opacity:0\}/);
 assert.doesNotMatch(css,/mova-truck-one-way[^\n;]*alternate/);
 assert.match(css,/@media\(prefers-reduced-motion:reduce\)\{\.moving-route-truck\{animation:none/);
});
test('shipment-size choice appears before methods, includes bags and is persisted',()=>{
 assert.ok(ui.indexOf('How much are you bringing?')<ui.indexOf('How should it get there?'));
 assert.match(ui,/shipmentSizes\.map/);
 assert.match(ui,/selectLoad\(o.key\)/);
 assert.match(ui,/onLoad\(v\);onService\(recommendedMethod\(v\)\)/);
 assert.match(helper,/2–3 checked bags/);
 assert.match(helper,/Several boxes/);
 assert.match(planner,/'bags','boxes','studio','one_bed','two_bed','three_plus'/);
 assert.match(planner,/movingLoad,movingPickupDate,rentalPreferences,matchPriorityInitialized/);
 assert.match(planner,/setMovingLoad\(s.movingLoad\)/);
});
test('recommendations cover bags, boxes, apartments and entire homes without forcing selection',()=>{
 assert.equal(guidance.recommendedMethod('bags'),'air');
 assert.equal(guidance.recommendedMethod('boxes'),'transport_only');
 assert.equal(guidance.recommendedMethod('studio'),'self_pack');
 assert.equal(guidance.recommendedMethod('one_bed'),'self_pack');
 assert.equal(guidance.recommendedMethod('two_bed'),'packing_and_transport');
 assert.equal(guidance.recommendedMethod('three_plus'),'packing_and_transport');
 assert.match(guidance.recommendationReason('boxes',3000),/compare parcel shipping/);
 assert.match(ui,/onClick=\{\(\)=>onService\(key\)\}/);
 assert.match(ui,/onClick=\{onFlights\}/);
 assert.match(planner,/onFlights=\{\(\)=>changeSection\('flights'\)\}/);
});
test('costs are published category benchmarks and never masquerade as live provider quotes',()=>{
 const truck=guidance.costBenchmarks.transport_only;
 const container=guidance.costBenchmarks.self_pack;
 const full=guidance.costBenchmarks.packing_and_transport;
 assert.deepEqual([truck.low,truck.high],[1785,3493]);
 assert.deepEqual([container.low,container.high],[2843,5136]);
 assert.deepEqual([full.low,full.high],[5032,7803]);
 assert.match(helper,/https:\/\/www.movebuddha.com\/blog\/the-cheapest-ways-to-move-cross-country\//);
 assert.match(helper,/https:\/\/www.delta.com\/us\/en\/baggage\/overview/);
 assert.match(ui,/Source:/);
 assert.match(ui,/not a live quote/i);
 assert.match(ui,/method-wide reference/);
 assert.equal(guidance.movaPlanningAllowance('air','bags',4000),null);
 assert.equal(guidance.movaPlanningAllowance('parcel','boxes',4000),null);
 assert.equal(guidance.movaPlanningAllowance('self_pack','studio',100),null);
 assert.equal(guidance.movaPlanningAllowance('self_pack','studio',4000),4000);
 assert.equal(guidance.movaPlanningAllowance('transport_only','one_bed',4000),2650);
 assert.equal(guidance.movaPlanningAllowance('packing_and_transport','two_bed',4000),6400);
 assert.match(planner,/movingAllowance:movingQuote\?\?suggestedMovingAllowance\?\?undefined/);
 assert.match(planner,/MOVA 2026 cross-country category midpoint; not a quote/);
});
test('provider cards include logos, direct websites, services and source links',()=>{
 for(const method of ['air','parcel','self_pack','packing_and_transport','transport_only']){
  const providers=guidance.movingProviders[method];
  assert.ok(providers.length>=3,method);
  for(const provider of providers){
   assert.match(provider.website,/^https:\/\/[a-z0-9.-]+\//);
   assert.ok(provider.name&&provider.domain&&provider.included&&provider.tip);
  }
 }
 assert.match(ui,/favicons\?domain=/);
 assert.match(ui,/p\.website/);
 assert.match(ui,/Visit provider/);
 assert.match(ui,/p\.included/);
 assert.match(ui,/p\.tip/);
});
test('pickup date, budget override, departure-city downsizing and rentals remain',()=>{
 assert.match(ui,/onPickupDate\(e.target.value\)/);
 assert.match(ui,/onMovingQuote\(v===''/);
 assert.match(ui,/cityQuery\('sell used furniture'\)/);
 assert.match(ui,/cityQuery\('furniture clothes donation drop off pickup'\)/);
 assert.match(ui,/cityQuery\('bulky item furniture recycling'\)/);
 assert.match(ui,/q:q\+' near '\+departure/);
 assert.match(ui,/onContinue/);
 assert.match(planner,/load=\{movingLoad\} onLoad=\{setMovingLoad\}/);
});
