import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url),ts=require('typescript');
function load(file){
 const js=ts.transpileModule(readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 const m={exports:{}};new Function('module','exports','require',js)(m,m.exports,require);return m.exports;
}
const prefs=load('src/lib/rental-preferences.ts');
const planner=readFileSync('src/components/Planner.tsx','utf8');
const ui=readFileSync('src/components/RentalPreferences.tsx','utf8');
const google=readFileSync('src/components/GoogleMap.tsx','utf8');
const places=readFileSync('src/app/api/places/route.ts','utf8');
const reverse=readFileSync('src/app/api/reverse-city/route.ts','utf8');
const routes=readFileSync('src/app/api/routes/route.ts','utf8');

test('five independent lifestyle ranks follow click order, not price style',()=>{
 let list=[];
 for(const key of ['commute','grocery','parks','nightlife','fitness'])list=prefs.toggleRankedPreference(list,key);
 assert.deepEqual(list.map(x=>x.key),['commute','grocery','parks','nightlife','fitness']);
 assert.deepEqual(list.map(x=>x.importance),[5,4,3,2,1]);
 list=prefs.toggleRankedPreference(list,'transit');
 assert.equal(list.length,5,'limit is five lifestyle priorities');
 list=prefs.toggleRankedPreference(list,'grocery');
 assert.deepEqual(list.map(x=>x.key),['commute','parks','nightlife','fitness']);
 list=prefs.toggleRankedPreference(list,'transit');
 assert.deepEqual(list.map(x=>x.key),['commute','parks','nightlife','fitness','transit']);
 assert.deepEqual(list.map(x=>x.importance),[5,4,3,2,1]);
 assert.deepEqual(prefs.toggleRankedPreference(list,'rent'),list,'price is not a ranked criterion');
});
test('old saves migrate without rankable rent or unsupported guessed characteristics',()=>{
 const old=[
  {key:'rent',importance:5},{key:'safety',importance:4},{key:'commute',importance:3},
  {key:'grocery',importance:2},{key:'quiet',importance:1}
 ];
 assert.deepEqual(prefs.normalizePreferences(old),[
  {key:'commute',importance:5},{key:'grocery',importance:4}
 ]);
 assert.equal(prefs.validRentTier('budget'),true);
 assert.equal(prefs.validRentTier('premium'),true);
});
test('price style is a separate selection with NO rank, while lifestyle has five chips',()=>{
 assert.match(ui,/RENT PREFERENCE/);
 assert.match(ui,/Separate from lifestyle/);
 assert.match(ui,/Best value/);
 assert.match(ui,/Balanced/);
 assert.match(ui,/Premium/);
 assert.match(ui,/onRentTierChange\(p.key\)/);
 assert.match(ui,/LIFESTYLE &amp; LOCATION/);
 assert.match(ui,/RENTAL_CRITERIA.filter/);
 assert.match(ui,/rental-chip-rank/);
 assert.match(ui,/const MAX=5/);
 assert.doesNotMatch(ui,/rank\('rent'\)/);
 assert.doesNotMatch(ui,/priceSelect\(p.key\)/);
 assert.match(ui,/disabled=\{disabled\|\|\(!selected&&preferences.length>=MAX\)\}/);
 assert.doesNotMatch(planner,/Add a listing/);
 assert.doesNotMatch(planner,/Filter properties/);
});
test('one spatial engine ranks every displayed rental; prices are scored separately',()=>{
 const engine=readFileSync('src/lib/spatial-accessibility.ts','utf8');
 assert.match(planner,/const displayRentals=matchRequested\?spatialRentals:\[\]/);
 assert.match(planner,/rankSpatialRentals\(allRentals/);
 assert.doesNotMatch(planner,/rankMovaHomes\(allRentals/);
 assert.match(engine,/function getPriceScore/);
 assert.match(ui,/More nearby options/);
 assert.match(ui,/QUICK_CHOICES/);
 assert.match(ui,/aria-expanded=\{showAll\}/);
});
test('all displayed location chips map to canonical Google Places kinds or Routes',()=>{
 const {GOOGLE_PLACE_TYPES}=load('src/lib/places-taxonomy.ts');
 assert.equal(prefs.RENTAL_CRITERIA.some(x=>x.key==='rent'),false);
 for(const c of prefs.RENTAL_CRITERIA){
  if(c.source==='google_places'){
   assert.ok(c.placeKind,'place kind required for '+c.key);
   assert.ok(GOOGLE_PLACE_TYPES[c.placeKind]?.length>0,'missing Google types for '+c.key);
  }else{assert.equal(c.source,'google_routes');assert.equal(c.key,'commute')}
 }
 assert.equal(prefs.RENTAL_CRITERIA.some(x=>['quiet','safety','space','pets'].includes(x.key)),false);
 assert.equal(prefs.RENTAL_CRITERIA.length>=10,true);
 assert.match(places,/getGooglePlaceTypes\(kind\)/);
});
test('Google maps are the sole embedded map in rentals, nearby and bridge views',()=>{
 assert.doesNotMatch(planner,/<LiveMap/);
 assert.match(planner,/<GoogleMap apiKey=\{GOOGLE\} center=\{center\}/);
 assert.match(planner,/nearby-google-map/);
 assert.match(planner,/bridge-google-map/);
 assert.match(google,/maps.googleapis.com\/maps\/api\/js/);
 assert.match(google,/map-credit/);
 assert.match(google,/onSelect\(r.id\)/);
 assert.match(google,/Google Maps could not load/);
});
test('Google server Places, geocoding and routes stay credential-gated and truthful',()=>{
 assert.match(places,/GOOGLE_MAPS_SERVER_API_KEY/);
 assert.match(places,/places.googleapis.com\/v1\/places:searchNearby/);
 assert.match(readFileSync('src/lib/places-taxonomy.ts','utf8'),/storage:\['storage'\]/);
 assert.match(places,/source:'Google Places/);
 assert.match(places,/GOOGLE_PLACES_UPSTREAM/);
 assert.match(reverse,/googleReverseCity/);
 assert.match(routes,/GOOGLE_ROUTES_API_KEY\|\|process.env.GOOGLE_MAPS_SERVER_API_KEY/);
 assert.match(planner,/The RealtyAPI key must be a Cloudflare Worker runtime Secret/);
});
