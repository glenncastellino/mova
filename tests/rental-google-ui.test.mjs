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

test('priority rank follows click order and removal compacts subsequent ranks',()=>{
 let list=[];
 for(const key of ['commute','grocery','parks','nightlife','fitness'])list=prefs.toggleRankedPreference(list,key);
 assert.deepEqual(list.map(x=>x.key),['commute','grocery','parks','nightlife','fitness']);
 assert.deepEqual(list.map(x=>x.importance),[5,4,3,2,1]);
 list=prefs.toggleRankedPreference(list,'safety');
 assert.equal(list.length,5,'limit is five');
 list=prefs.toggleRankedPreference(list,'grocery');
 assert.deepEqual(list.map(x=>x.key),['commute','parks','nightlife','fitness']);
 assert.deepEqual(list.map(x=>x.importance),[5,4,3,2]);
 list=prefs.toggleRankedPreference(list,'safety');
 assert.deepEqual(list.map(x=>x.key),['commute','parks','nightlife','fitness','safety']);
});
test('compact priority chips include budget, balanced and luxury as rankable selections',()=>{
 assert.match(ui,/priceSelect\(p.key\)/);
 assert.match(ui,/Budget-friendly/);
 assert.match(ui,/Balanced price/);
 assert.match(ui,/Luxury/);
 assert.match(ui,/rental-chip-rank/);
 assert.match(ui,/aria-pressed/);
 assert.match(ui,/disabled=\{!selected&&preferences.length>=MAX\}/);
 assert.doesNotMatch(ui,/Importance of/);
 assert.doesNotMatch(planner,/Add a listing/);
 assert.doesNotMatch(planner,/Filter properties/);
 assert.doesNotMatch(planner,/mapProvider/);
});
test('rental price style changes transparent list ordering without an ML claim',()=>{
 assert.match(planner,/pricePriority&&rentTier==='budget'\?a.price-b.price/);
 assert.match(planner,/rentTier==='premium'/);
 assert.match(ui,/No ML suitability score is claimed yet/);
 assert.match(planner,/rentalRank\(a.price/);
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
 assert.match(places,/storage:\['storage'\]/);
 assert.match(places,/source:'Google Places'/);
 assert.match(places,/GOOGLE_PLACES_UNAVAILABLE/);
 assert.match(reverse,/googleReverseCity/);
 assert.match(routes,/GOOGLE_ROUTES_API_KEY\|\|process.env.GOOGLE_MAPS_SERVER_API_KEY/);
 assert.match(planner,/Google Maps alone does not supply live rental inventory/);
});
