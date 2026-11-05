import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const ts=require('typescript');
const cache=new Map();
function loadTS(path){
 if(cache.has(path))return cache.get(path);
 const js=ts.transpileModule(readFileSync(path,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 const m={exports:{}};
 new Function('module','exports','require',js)(m,m.exports,(id)=>{
   if(id==='./planning')return loadTS('src/lib/planning.ts');
   if(id==='./net')return {isCoordinate:(lat,lon)=>Number.isFinite(lat)&&Number.isFinite(lon)&&Math.abs(lat)<=90&&Math.abs(lon)<=180};
   return require(id);
 });
 cache.set(path,m.exports);return m.exports;
}
const {realtyBuilding,normalizeRealtyUnits}=loadTS('src/lib/realtyapi.ts');
const {rankBuildingDiscovery,advertisedRange}=loadTS('src/lib/building-match.ts');
const b=(id,range,lat=33.45,lon=-112.08)=>({
 id,name:'Example community '+id,address:'Test address',lat,lon,rentRange:range,
 bedRange:'1 - 3 Beds',source:'RealtyAPI',status:'Building range only'
});
const base=(changes={})=>({
 center:{lat:33.45,lon:-112.08},office:{lat:33.45,lon:-112.08},remote:false,
 preferences:[{key:'commute',importance:5},{key:'grocery',importance:4},{key:'healthcare',importance:3}],
 pois:[{id:'g1',kind:'grocery',lat:33.4505,lon:-112.08},{id:'h1',kind:'healthcare',lat:33.453,lon:-112.084}],
 placeDataAvailable:true,coverageRadiusKm:8,method:'weighted',rentTier:'budget',
 housingLow:1000,housingHigh:1600,...changes
});
test('RealtyAPI search-level building fields are real discovery, not unit quotes',()=>{
 const row=realtyBuilding({listingKey:'abc',name:'Test Terrace',oneLineAddress:'100 Example Ave, Phoenix, AZ',
  latitude:33.45,longitude:-112.08,rentRange:'$698 - 3,100',bedRange:'Studio - 4 Beds',
  availabilityText:'Available Now',hasAvailabilities:true,amenityNames:['Gym','Pool'],phone:'555-0101'});
 assert.ok(row);assert.equal(row.rentRange,'$698 - 3,100');
 assert.equal(row.bedRange,'Studio - 4 Beds');assert.equal(row.hasAvailabilities,true);
 assert.deepEqual(row.amenities,['Gym','Pool']);
 assert.deepEqual(normalizeRealtyUnits({searchResults:[row]},row,1),[]);
});
test('building rent range formats are parsed for discovery ordering only',()=>{
 assert.deepEqual(advertisedRange('$698 - 3,100'),[698,3100]);
 assert.deepEqual(advertisedRange('$1,285 - 2,289'),[1285,2289]);
 assert.deepEqual(advertisedRange('No price supplied'),null);
});
test('ranking measures area fit on real coordinates and never invents a unit price',()=>{
 const results=rankBuildingDiscovery([b('1','$1,200 - 2,200'),b('2','$1,800 - 3,000',33.46,-112.1)],base());
 assert.equal(results.length,2);assert.ok(results[0].areaScore!==null);
 assert.equal(results[0].price,undefined,'building must never become a priced Rental');
 assert.ok(results[0].distanceKm>=0);
});
test('building discovery remains visible if open amenity API fails and no scores are claimed',()=>{
 const r=rankBuildingDiscovery([b('1','$1,000 - 1,600'),b('2','$1,800 - 2,300')],
  base({placeDataAvailable:false,pois:[]}));
 assert.equal(r.length,2);
 assert.ok(r.every(x=>x.areaScore===null));
 assert.equal(r[0].id,'1','price style can order advertised ranges without treating them as quotes');
});
test('remote work ignores commute and incomplete map coverage stays unscored',()=>{
 const results=rankBuildingDiscovery([b('1','$1,200 - 1,700')],base({
  remote:true,office:undefined,preferences:[{key:'commute',importance:5},{key:'parks',importance:4}],
  pois:[],placeDataAvailable:false
 }));
 assert.equal(results[0].areaScore,null);
});
test('no automatic RealtyAPI per-building detail credits without explicit environment flag',()=>{
 const adapter=readFileSync('src/lib/realtyapi.ts','utf8');
 assert.match(adapter,/REALTYAPI_DETAILS_ENABLED/);
 assert.match(adapter,/input\.maxDetails\?\?3/);
 const route=readFileSync('src/app/api/rentals/route.ts','utf8');
 assert.match(route,/listings,buildings/);
 assert.match(route,/validBedroomChoice/);
  assert.doesNotMatch(route,/haversine/);
});
test('MOVA Rentals consistently renders spatial building leads and map pins',()=>{
 const planner=readFileSync('src/components/Planner.tsx','utf8');
 const google=readFileSync('src/components/GoogleMap.tsx','utf8');
 const cards=readFileSync('src/components/SpatialResults.tsx','utf8');
 assert.match(planner,/rankSpatialBuildings\(marketBuildings/);
 assert.match(planner,/<SpatialBuildingCards buildings=\{spatialBuildings\} selectedId/);
 assert.match(planner,/buildings=\{matchRequested\?spatialBuildings\.slice\(0,30\):\[\]\}/);
 assert.doesNotMatch(planner,/rankBuildingDiscovery/);
 assert.match(cards,/mova-community-rent/);
 assert.match(cards,/View listing/);
 assert.match(google,/for\(const \[i,b\] of buildings\.entries\(\)\)/);
 assert.match(google,/b\.rentRange\+' · '\+b\.bedRange/);
});
test('MOVA Match uses Google Places New server endpoint and browser fallback only',()=>{
 const helper=readFileSync('src/lib/google-spatial-browser.ts','utf8');
 const planner=readFileSync('src/components/Planner.tsx','utf8');
 const route=readFileSync('src/app/api/spatial/places/route.ts','utf8');
 assert.match(helper,/importLibrary\('places'\)/);
 assert.match(helper,/Place\.searchNearby/);
 assert.match(planner,/findGoogleSpatialInBrowser\(points,selectedKinds\)/);
 assert.match(planner,/dataJson<GoogleSpatialResult>\('\/api\/spatial\/places'/);
 assert.match(route,/places\.googleapis\.com\/v1\/places:searchNearby/);
 assert.doesNotMatch(route,/overpass-api|overpass\.kumi/);
});
