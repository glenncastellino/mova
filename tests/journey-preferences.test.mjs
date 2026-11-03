import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url),ts=require('typescript');
function load(path){
 const js=ts.transpileModule(readFileSync(path,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 const mod={exports:{}};new Function('module','exports','require',js)(mod,mod.exports,require);return mod.exports;
}
const prefs=load('src/lib/rental-preferences.ts');
test('rental preferences accept up to five unique valid rated attributes',()=>{
 const input=[
  {key:'rent',importance:5},{key:'safety',importance:4},{key:'transit',importance:3},
  {key:'grocery',importance:2},{key:'pets',importance:1},
  {key:'nightlife',importance:5},{key:'rent',importance:1}
 ];
 assert.deepEqual(prefs.normalizePreferences(input),input.slice(0,5));
 assert.equal(prefs.normalizePreferences(null).length,0);
});
test('reject missing, fractional or out-of-range weights and unsupported criteria',()=>{
 assert.deepEqual(prefs.normalizePreferences([
  {key:'grocery',importance:2.5},{key:'rent',importance:0},{key:'nightlife',importance:6},
  {key:'unknown',importance:5},{key:'commute',importance:3}
 ]),[{key:'commute',importance:3}]);
 assert.equal(prefs.validRentTier('mid_market'),true);
 assert.equal(prefs.validRentTier('all_rentals'),false);
});
test('results sidebar follows flights → moving → rentals → bridge → nearby → money',()=>{
 const s=readFileSync('src/components/ResultsNavigation.tsx','utf8');
 const order=[...s.matchAll(/\{id:'(flights|moving|housing|landing|local|money)',/g)].map(x=>x[1]);
 assert.deepEqual(order,['flights','moving','housing','landing','local','money']);
 assert.match(s,/name:'Rentals'/);
 assert.match(s,/name:'Bridge stay'/);
});
test('moving step has no fabricated vendor rates and sends user-entered amount to budget',()=>{
 const ui=readFileSync('src/components/MovingPlanner.tsx','utf8');
 const plan=readFileSync('src/components/Planner.tsx','utf8');
 assert.match(ui,/Companies above are examples, not live search results/);
 assert.match(ui,/Compare more quotes/);
 assert.match(ui,/onMovingQuote/);
 assert.match(ui,/method-wide reference/);
 assert.match(plan,/movingAllowance:movingQuote\?\?suggestedMovingAllowance\?\?undefined/);
 assert.match(plan,/mova-v03/);
 assert.match(plan,/rentalPreferences,rentTier/);
});
test('rental selection exposes real listed availability or explicitly missing date; bridge uses selected rental',()=>{
 const plan=readFileSync('src/components/Planner.tsx','utf8');
 assert.match(plan,/leaseModel\(arrival,selected\?\.availableDate/);
 assert.match(plan,/Listed available from/);
 assert.match(plan,/Move-in date not provided/);
 assert.match(plan,/selected\.availableDate>arrival/);
 assert.match(plan,/changeSection\('landing'\)/);
 assert.match(plan,/The selected rental has no published move-in date/);
});
test('preferences do not masquerade as trained ML scores',()=>{
 const ui=readFileSync('src/components/RentalPreferences.tsx','utf8');
 const plan=readFileSync('src/components/Planner.tsx','utf8');
 assert.match(ui,/No ML suitability score is claimed yet/);
 assert.match(ui,/const MAX=5/);
 assert.match(ui,/First tap = #1 priority/);
 assert.match(ui,/rental-chip-rank/);
 assert.match(ui,/Clear all/);
 assert.match(ui,/priceSelect\(p.key\)/);
 assert.doesNotMatch(ui,/Importance of/);
 assert.match(plan,/<RentalPreferences/);
 assert.match(plan,/setRentalPreferences\(normalizePreferences/);
});
