import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url),ts=require('typescript');
const loaded=new Map();
function load(path){
 if(loaded.has(path))return loaded.get(path);
 const code=ts.transpileModule(readFileSync(path,'utf8'),{compilerOptions:{
  module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 const m={exports:{}};loaded.set(path,m.exports);
 new Function('module','exports','require',code)(m,m.exports,id=>{
  if(id==='./planning')return load('src/lib/planning.ts');
  if(id==='./bedrooms')return load('src/lib/bedrooms.ts');
  if(id==='./places-taxonomy')return load('src/lib/places-taxonomy.ts');
  return require(id);
 });return m.exports;
}
const {planGoogleSpatialQueries,normalizeNearbyGooglePlaces,dedupeGooglePoints}=load('src/lib/google-spatial.ts');
const {rankSpatialRentals}=load('src/lib/spatial-accessibility.ts');
const makeHome=(id,lat,lon)=>({id,address:id,lat,lon,price:2100,bedrooms:2,
 bathrooms:1,sqft:950,source:'RealtyAPI',status:'Zillow rental listing'});
function opts(homes,zones,pois,preferences=[{key:'grocery',importance:5}]){
 return {city:{lat:42.36,lon:-71.06},office:{lat:42.36,lon:-71.06},remote:false,rentTier:'mid_market',
  preferences,minimumBedrooms:2,housingLow:1500,housingHigh:2500,
  pois,queriedKinds:['grocery','food'],poiCenter:{lat:42.36,lon:-71.06},coverageRadiusKm:0,
  googleCoverage:zones};
}
test('Google query planner uses selected Zillow rental locations rather than a workplace cutoff',()=>{
 const homes=[{lat:42.36,lon:-71.06},{lat:42.41,lon:-71.14},{lat:42.48,lon:-71.20}];
 const jobs=planGoogleSpatialQueries(homes,['commute','grocery','food']);
 assert.ok(jobs.length>=2&&jobs.length<=20);
 assert.deepEqual([...new Set(jobs.map(j=>j.kind))],['grocery','food']);
 for(const home of homes){
  for(const kind of ['grocery','food']){
   assert.ok(jobs.some(j=>j.kind===kind&&load('src/lib/planning.ts').haversine(home,j.center)<=j.radiusMeters/1000),
    'Every rental must be covered in each selected category');
  }
 }
 assert.ok(jobs.every(j=>j.radiusMeters<=50000&&j.radiusMeters>0));
 assert.ok(jobs.every(j=>j.types.length>=1));
});
test('small rental cluster uses one Google search neighborhood, no unneeded neighborhood calls',()=>{
 const homes=[{lat:33.45,lon:-112.08},{lat:33.451,lon:-112.081},{lat:33.452,lon:-112.083}];
 const jobs=planGoogleSpatialQueries(homes,['grocery','food','shopping']);
 assert.equal(jobs.length,3);
 assert.ok(jobs.every(j=>j.radiusMeters>=1500));
});
test('a bounded twenty-property search cannot exceed twenty Google Places billable requests',()=>{
 const homes=Array.from({length:20},(_,i)=>({lat:33.35+i*.019,lon:-112.3+i*.02}));
 const jobs=planGoogleSpatialQueries(homes,['grocery','food','shopping','healthcare','parks']);
 assert.ok(jobs.length<=20);
 assert.ok(new Set(jobs.map(j=>j.kind)).size===5);
});
test('Google REST place response extracts actual name, location and coverage counts',()=>{
 const job=planGoogleSpatialQueries([{lat:42.36,lon:-71.06}],['grocery'])[0];
 const data=normalizeNearbyGooglePlaces({places:[{id:'ChIJ123',location:{latitude:42.361,longitude:-71.06},
  displayName:{text:'Sample Supermarket'}}]},job);
 assert.equal(data.pois[0].name,'Sample Supermarket');
 assert.equal(data.pois[0].source,'Google Places');
 assert.equal(data.zone.returned,1);
 assert.equal(data.zone.limited,false);
});
test('Google Place IDs are deduped within a criterion, not between different criteria',()=>{
 const p={id:'G1',kind:'grocery',lat:42.36,lon:-71.06,source:'Google Places'};
 assert.equal(dedupeGooglePoints([p,p,{...p,kind:'shopping'}]).length,2);
});
test('apartment outside the old 13km window scores groceries when Google coverage reaches it',()=>{
 const remote=makeHome('remoteBoston',42.53,-71.08);
 const zone={kind:'grocery',center:{lat:42.53,lon:-71.08},radiusKm:7,returned:5,limited:false};
 const pois=[{id:'G1',kind:'grocery',lat:42.532,lon:-71.08,source:'Google Places'}];
 const ranked=rankSpatialRentals([remote],opts([remote],[zone],pois));
 assert.equal(ranked.length,1);
 assert.ok(ranked[0].spatial.metrics[0].score>0);
 assert.ok(ranked[0].spatial.overall>0);
 assert.equal(ranked[0].spatial.metrics[0].source,'Google Places (New)');
});
test('no rental radius filter: even a far listing is not deleted',()=>{
 const home=makeHome('farListing',43.01,-71.06);
 const ranked=rankSpatialRentals([home],opts([home],[],[]));
 assert.equal(ranked.length,1);
 assert.equal(ranked[0].spatial.metrics[0].score,null);
});
test('failed Google category is Unknown, never mis-scored as zero',()=>{
 const home=makeHome('a',42.36,-71.06);
 const result=rankSpatialRentals([home],opts([home],[],[]));
 assert.equal(result[0].spatial.metrics[0].score,null);
 assert.equal(result[0].spatial.confidence,0);
});
test('successful non-saturated Google category with zero places can have score zero',()=>{
 const home=makeHome('a',42.36,-71.06);
 const zone={kind:'grocery',center:{lat:42.36,lon:-71.06},radiusKm:7,returned:0,limited:false};
 const result=rankSpatialRentals([home],opts([home],[zone],[]));
 assert.equal(result[0].spatial.metrics[0].score,0);
});
test('Google 20-result cap with no observed nearby groceries is Unknown, not zero',()=>{
 const home=makeHome('a',42.36,-71.06);
 const zone={kind:'grocery',center:{lat:42.36,lon:-71.06},radiusKm:8,returned:20,limited:true};
 const result=rankSpatialRentals([home],opts([home],[zone],[]));
 assert.equal(result[0].spatial.metrics[0].score,null);
 assert.match(result[0].spatial.metrics[0].reason,/20 places/);
});
test('nearer real Google grocery evidence ranks two rentals differently',()=>{
 const a=makeHome('near',42.36,-71.06),b=makeHome('far',42.43,-71.11);
 const zones=[{kind:'grocery',center:{lat:42.36,lon:-71.06},radiusKm:14,returned:8,limited:false}];
 const pois=[{id:'G1',kind:'grocery',lat:42.3602,lon:-71.06,source:'Google Places'}];
 const r=rankSpatialRentals([b,a],opts([a,b],zones,pois));
 assert.equal(r[0].id,'near');
 assert.ok(r[0].spatial.overall>r[1].spatial.overall);
});
test('Google-only API route accepts POST; no Overpass/OSM remains in matching',()=>{
 const route=readFileSync('src/app/api/spatial/places/route.ts','utf8');
 const ui=readFileSync('src/components/Planner.tsx','utf8');
 const nearby=readFileSync('src/app/api/places/route.ts','utf8');
 assert.match(route,/places.googleapis.com\/v1\/places:searchNearby/);
 assert.match(route,/export async function POST/);
 assert.match(route,/GOOGLE_MAPS_SERVER_API_KEY/);
 assert.doesNotMatch(route,/Overpass|OpenStreetMap|osm:|overpass-api/);
 assert.match(ui,/findGoogleSpatialInBrowser/);
 assert.match(ui,/googleCoverage:googleZones/);
 assert.doesNotMatch(ui,/\/api\/spatial\/places\?\$\{q\}/);
 assert.doesNotMatch(nearby,/OpenStreetMap|overpass-api|overpass.kumi/);
});
