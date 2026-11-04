import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url),ts=require('typescript');
function load(path){
 const js=ts.transpileModule(readFileSync(path,'utf8'),{
  compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}
 }).outputText;
 const m={exports:{}};
 new Function('module','exports','require',js)(m,m.exports,id=>{
  if(id==='./places-taxonomy')return load('src/lib/places-taxonomy.ts');
  return require(id);
 });return m.exports;
}
const {eligibleGoogleMatchKinds,findGoogleMatchPlaces}=load('src/lib/google-match-places.ts');
test('only user-selected Google Places categories require calls; commute is Google Routes',async()=>{
 assert.deepEqual(eligibleGoogleMatchKinds(['commute','grocery','healthcare','grocery']),
   ['grocery','healthcare']);
 const result=await findGoogleMatchPlaces({lat:33.45,lon:-112.08},['commute']);
 assert.equal(result.status,'not_needed');
 assert.equal(result.requestedCategories,0);
});
test('Google Places JS search uses existing browser Maps key, bounded queries and no persistent cache',async()=>{
 const calls=[];
 const previous=globalThis.window;
 globalThis.window={
  __movaGooglePromise:Promise.resolve(),
  google:{maps:{importLibrary:async name=>{
   assert.equal(name,'places');
   return {SearchNearbyRankPreference:{DISTANCE:'DISTANCE'},
    Place:{searchNearby:async req=>{
     calls.push(req);
     return {places:[{id:'G-01',location:{lat:()=>33.45,lng:()=>-112.08}}]};
    }}};
  }}}
 };
 try{
  const d=await findGoogleMatchPlaces({lat:33.45,lon:-112.08},['commute','grocery','healthcare']);
  assert.equal(d.status,'live');assert.equal(d.pois.length,2);assert.equal(calls.length,2);
  for(const c of calls){
   assert.deepEqual(c.fields,['id','location']);
   assert.equal(c.locationRestriction.radius,8000);
   assert.equal(c.maxResultCount,20);
   assert.equal(c.rankPreference,'DISTANCE');
  }
  assert.ok(d.pois.every(p=>p.lat===33.45&&p.lon===-112.08));
 }finally{globalThis.window=previous}
});
test('missing Places library reports error and never invents amenities',async()=>{
 const previous=globalThis.window;
 globalThis.window={google:{maps:{importLibrary:async()=>({})}}};
 try{await assert.rejects(()=>findGoogleMatchPlaces({lat:33.45,lon:-112.08},['grocery']),/not enabled/)}
 finally{globalThis.window=previous}
});
test('rental endpoint uses RealtyAPI exclusively and exposes safe zero-credit configuration check',()=>{
 const route=readFileSync('src/app/api/rentals/route.ts','utf8');
 assert.match(route,/fetchZillowRealtyListings/);
 assert.match(route,/REALTYAPI_KEY/);
 assert.match(route,/p.get\("status"\)==="1"/);
 assert.doesNotMatch(route,/RENTCAST_API_KEY|api\.rentcast\.io/);
 assert.match(route,/source:"RealtyAPI"/);
});

test('avoids paid Google Places calls when RealtyAPI has no rental candidates',()=>{
 const planner=readFileSync('src/components/Planner.tsx','utf8');
 assert.match(planner,/hasCandidates=await loadRentals/);
 assert.match(planner,/if\(!hasCandidates\)/);
 assert.match(planner,/Google Places lookup skipped because there are no mapped Zillow results to score/);
});
