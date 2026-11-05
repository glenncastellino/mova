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
test('five valid lifestyle preferences remain after migrating old ranked price and unsupported traits',()=>{
 const input=[
  {key:'rent',importance:5},{key:'safety',importance:4},{key:'transit',importance:3},
  {key:'grocery',importance:2},{key:'nightlife',importance:5},{key:'parks',importance:1},
  {key:'fitness',importance:2},{key:'food',importance:3},{key:'grocery',importance:2}
 ];
 assert.deepEqual(prefs.normalizePreferences(input),[
  {key:'transit',importance:5},{key:'grocery',importance:4},{key:'nightlife',importance:3},
  {key:'parks',importance:2},{key:'fitness',importance:1}
 ]);
 assert.equal(prefs.normalizePreferences(null).length,0);
});
test('reject unsupported, fractional and out-of-range weights; keep price style separate',()=>{
 assert.deepEqual(prefs.normalizePreferences([
  {key:'grocery',importance:2.5},{key:'rent',importance:5},{key:'nightlife',importance:6},
  {key:'unknown',importance:5},{key:'commute',importance:3}
 ]),[{key:'commute',importance:5}]);
 assert.equal(prefs.validRentTier('mid_market'),true);
 assert.equal(prefs.validRentTier('premium'),true);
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
 assert.match(plan,/rentalPreferences,matchPriorityInitialized:true/);
});
test('rental selection exposes real listed availability or explicitly missing date; bridge uses selected rental',()=>{
 const plan=readFileSync('src/components/Planner.tsx','utf8');
 assert.match(plan,/leaseModel\(arrival,selected\?\.availableDate/);
 assert.match(plan,/Listed available from/);
 assert.match(plan,/Move-in availability not published/);
 assert.match(plan,/selected\.availableDate>arrival/);
 assert.match(plan,/changeSection\('landing'\)/);
 assert.match(plan,/The selected rental has no published move-in date/);
});
test('preferences do not masquerade as trained ML scores',()=>{
 const ui=readFileSync('src/components/RentalPreferences.tsx','utf8');
 const plan=readFileSync('src/components/Planner.tsx','utf8');
 assert.match(ui,/RENTAL_CRITERIA\.filter/);
 assert.match(readFileSync('src/components/SpatialResults.tsx','utf8'),/Google Places/);
 assert.match(ui,/const MAX=5/);
 assert.match(ui,/Pick the places that matter most/i);
 assert.match(ui,/rental-chip-rank/);
 assert.match(ui,/Clear/);
 assert.doesNotMatch(ui,/onRentTierChange|Separate from lifestyle|RENT PREFERENCE/);
 assert.doesNotMatch(ui,/Importance of/);
 assert.match(plan,/<RentalPreferences/);
 assert.match(plan,/setRentalPreferences\(normalizePreferences/);
});
