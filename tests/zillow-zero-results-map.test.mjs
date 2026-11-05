import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url),ts=require('typescript');
function load(){
 const js=ts.transpileModule(readFileSync('src/lib/zillow-realtyapi.ts','utf8'),{
  compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 const module={exports:{}};
 new Function('module','exports','require',js)(module,module.exports,id=>{
   if(id==='./net')return {isCoordinate:(lat,lon)=>Number.isFinite(lat)&&Number.isFinite(lon)&&Math.abs(lat)<=90&&Math.abs(lon)<=180};
   return require(id);
 });
 return module.exports;
}
const {makeZillowAiPrompt,normalizeZillowSearch,extractZillowResults}=load();
test('city-first AI query is short and has no unrequested hard affordability ceiling',()=>{
 const prompt=makeZillowAiPrompt({location:'Los Angeles, CA',minimumBedrooms:2,maxRent:2500});
 assert.equal(prompt,'2 bedroom homes for rent in Los Angeles, CA');
 assert.doesNotMatch(prompt,/2500|asking price|return coordinates/);
});
test('unmapped Zillow records are retained as address-only results instead of vanishing',()=>{
 const payload={resultsCount:{totalMatchingCount:31},searchResults:[
  {property:{zpid:100,address:{streetAddress:'10 Map Ave',city:'Los Angeles',state:'CA'},
   latitude:34.10,longitude:-118.25,bedrooms:2,homeStatus:'FOR_RENT',price:{value:2200}}},
  {property:{zpid:101,address:{streetAddress:'20 No Geo St',city:'Los Angeles',state:'CA'},
   bedrooms:3,homeStatus:'FOR_RENT',price:{value:2350}}},
  {property:{zpid:102,address:{streetAddress:'30 Sales St',city:'Los Angeles',state:'CA'},
   latitude:34.2,longitude:-118.2,price:{value:800000},homeStatus:'FOR_SALE'}},
  {property:{zpid:103,address:{streetAddress:'40 Small St',city:'Los Angeles',state:'CA'},
   latitude:34.2,longitude:-118.2,bedrooms:1,homeStatus:'FOR_RENT',price:{value:1800}}},
  {property:{zpid:104,address:{streetAddress:'50 No Price St',city:'Los Angeles',state:'CA'},
   location:{latitude:34.15,longitude:-118.3},bedrooms:2,homeStatus:'FOR_RENT'}}
 ]};
 const data=normalizeZillowSearch(payload,2);
 assert.equal(data.listings.length,1);
 assert.equal(data.buildings.length,1);
 assert.equal(data.unmapped.length,1);
 assert.equal(data.unmapped[0].address,'20 No Geo St, Los Angeles, CA');
 assert.equal(data.unmapped[0].price,2350);
 assert.deepEqual({sale:data.diagnostics.excludedForSale,beds:data.diagnostics.excludedTooFewBeds},
   {sale:1,beds:1});
 assert.equal(data.diagnostics.rawTotalMatching,31);
 assert.equal(data.searchCount,5);
});
test('normalizer accepts data.searchResults, Zillow props and nested results envelopes',()=>{
 const record={zpid:18,streetAddress:'1 Home Way',city:'Phoenix',state:'AZ',
  lat:33.45,lng:-112.08,bedrooms:2,price:'$2,200/mo',homeStatus:'FOR_RENT'};
 for(const body of [{data:{searchResults:[record]}},{props:[record]},{results:{searchResults:[record]}}]){
  const d=normalizeZillowSearch(body,2);
  assert.equal(d.listings.length,1);
  assert.equal(d.listings[0].price,2200);
 }
 const zero=extractZillowResults({searchResults:[]});
 assert.equal(zero.recognized,true);
 assert.equal(zero.items.length,0);
});
test('front end exposes exact prompt, diagnostic counts, alternate search mode and unmapped cards',()=>{
 const ui=readFileSync('src/components/Planner.tsx','utf8');
 assert.match(ui,/Zillow search:/);
 assert.match(ui,/zillowDiagnostics\.providerCount/);
 assert.match(ui,/zillowUnmapped\.map/);
 assert.match(ui,/Nearby map search/);
 assert.match(ui,/rentalsLoadedFor\.current='';/);
});
test('map viewport fits results and office rather than fixed list-dependent zoom',()=>{
 const map=readFileSync('src/components/GoogleMap.tsx','utf8');
 assert.match(map,/g\.fitBounds\(bounds,48\)/);
 assert.match(map,/if\(!homes\.length\)pts\.unshift\(center\)/);
 assert.match(map,/home=rentals\.find\(r=>r\.id===selected\)/);
 assert.doesNotMatch(map,/buildings\.length>9\?10:12/);
});
test('backend provides reasoned response counters and uses the destination city, not workplace filtering',()=>{
 const route=readFileSync('src/app/api/rentals/route.ts','utf8');
 assert.match(route,/diagnostics:diagnostic/);
 assert.match(route,/searchPrompt:mode==='ai'/);
 assert.doesNotMatch(route,/haversine\(/);
 assert.match(route,/bedroomIsMatch/);
 assert.doesNotMatch(route,/high\*1\.8|high\*1\.4/);
});
