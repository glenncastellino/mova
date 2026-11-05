import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url),ts=require('typescript');
const memory=new Map();
function load(path){
 if(memory.has(path))return memory.get(path);
 const code=ts.transpileModule(readFileSync(path,'utf8'),{
  compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 const module={exports:{}};memory.set(path,module.exports);
 new Function('module','exports','require',code)(module,module.exports,id=>{
  if(id==='./places-taxonomy')return load('src/lib/places-taxonomy.ts');
  if(id==='./planning')return load('src/lib/planning.ts');
  if(id==='./google-spatial')return load('src/lib/google-spatial.ts');
  return require(id);
 });return module.exports;
}
const {findGoogleSpatialInBrowser}=load('src/lib/google-spatial-browser.ts');
test('no Google Places calls for commute-only preferences',async()=>{
 const d=await findGoogleSpatialInBrowser([{lat:33.45,lon:-112.08}],['commute']);
 assert.equal(d.status,'not_needed');assert.equal(d.requested,0);
});
test('existing Google Maps browser key calls Places New with includedTypes across rented neighborhoods',async()=>{
 const prev=globalThis.window,calls=[];
 globalThis.window={__movaGooglePromise:Promise.resolve(),
  google:{maps:{importLibrary:async name=>{
   assert.equal(name,'places');return {SearchNearbyRankPreference:{DISTANCE:'DISTANCE'},
    Place:{searchNearby:async req=>{
     calls.push(req);
     return {places:[{id:'Google-01',displayName:'Sample Place',
       location:{lat:()=>33.45,lng:()=>-112.08}}]};
    }}};
  }}}};
 try{
  const d=await findGoogleSpatialInBrowser([{lat:33.45,lon:-112.08}],
   ['commute','grocery','healthcare']);
  assert.equal(d.status,'live');
  assert.equal(d.pois.length,2);assert.equal(calls.length,2);
  assert.ok(d.coverage.length===2);
  for(const c of calls){
   assert.deepEqual(c.fields,['id','location','displayName']);
   assert.ok(c.includedTypes.length>=1);
   assert.equal(c.includedPrimaryTypes,undefined);
   assert.ok(c.locationRestriction.radius>0);
   assert.equal(c.maxResultCount,20);
   assert.equal(c.rankPreference,'DISTANCE');
  }
 }finally{globalThis.window=prev}
});
test('Google Places browser fallback fails clearly when Places New library is not enabled',async()=>{
 const prev=globalThis.window;
 globalThis.window={google:{maps:{importLibrary:async()=>({})}}};
 try{await assert.rejects(
  ()=>findGoogleSpatialInBrowser([{lat:33.45,lon:-112.08}],['grocery']),/not enabled/)}
 finally{globalThis.window=prev}
});
test('RealtyAPI Apartments.com is the only rental search in the MOVA endpoint',()=>{
 const route=readFileSync('src/app/api/rentals/route.ts','utf8');
 assert.match(route,/fetchApartmentsRealtyListings/);
 assert.match(route,/REALTYAPI_KEY/);
 assert.match(route,/p.get\('status'\)==='1'/);
 assert.match(route,/provider:'Apartments.com'/);
 assert.doesNotMatch(route,/fetchZillowRealtyListings|RENTCAST_API_KEY/);
});
test('Google Places is only fetched if Apartments.com returns mappable candidates',()=>{
 const planner=readFileSync('src/components/Planner.tsx','utf8');
 assert.match(planner,/const loaded=await loadRentals/);
 assert.match(planner,/if\(!hasCandidates\)/);
 assert.match(planner,/No Apartments.com communities found/);
 assert.match(planner,/findGoogleSpatialInBrowser/);
});
