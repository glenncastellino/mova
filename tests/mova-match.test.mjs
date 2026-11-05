import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url),ts=require('typescript');
function loadTS(path){
  const js=ts.transpileModule(readFileSync(path,'utf8'),{compilerOptions:{
    module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022
  }}).outputText;
  const m={exports:{}};
  const custom=id=>{
    if(id==='./planning')return loadTS('src/lib/planning.ts');
    if(id==='./net')return {isCoordinate:(lat,lon)=>Number.isFinite(lat)&&Number.isFinite(lon)&&Math.abs(lat)<=90&&Math.abs(lon)<=180};
    return require(id);
  };
  new Function('module','exports','require',js)(m,m.exports,custom);
  return m.exports;
}
const {rankMovaHomes}=loadTS('src/lib/mova-match.ts');
const {realtyBuilding,normalizeRealtyUnits}=loadTS('src/lib/realtyapi.ts');
const city={lat:33.45,lon:-112.08},office={lat:33.45,lon:-112.09};
const home=(id,price,beds,lat=33.45,lon=-112.081)=>({id,address:'Source unit '+id,price,
  lat,lon,bedrooms:beds,bathrooms:1,sqft:700,source:'RentCast',status:'Active'});
const base=(changes={})=>({
  city,office,workMode:'workplace',rentTier:'mid_market',housingLow:1100,housingHigh:1600,
  minimumBedrooms:1,preferences:[{key:'grocery',importance:5},{key:'commute',importance:4}],
  pois:[{id:'g1',kind:'grocery',lat:33.45,lon:-112.082}],coverageRadiusKm:14,
  placeDataAvailable:true,method:'weighted',...changes
});
test('scores source-backed units with MOVA preference keys; keeps price tier separate',()=>{
  const ranked=rankMovaHomes([home('a',1200,1),home('b',1700,1,33.57,-112.05)],base());
  assert.equal(ranked.length,2);
  assert.ok(ranked[0].matchScore!==null);
  assert.equal(ranked[0].features[0].key,'grocery');
  assert.equal(ranked[0].features[0].evidence,'google-places');
  assert.ok(ranked[0].why.some(x=>x.includes('Move-in date')));
});
test('remote commute is not converted into an invented commute score',()=>{
  const res=rankMovaHomes([home('a',1300,1)],base({workMode:'remote',office:undefined,
    preferences:[{key:'commute',importance:5}]}));
  assert.equal(res[0].features[0].score,null);
  assert.equal(res[0].features[0].evidence,'remote-not-applicable');
  assert.equal(res[0].matchScore,null);
});
test('missing POI coverage is unknown rather than a zero category score',()=>{
  const res=rankMovaHomes([home('a',1400,1)],base({pois:[],placeDataAvailable:false,
    preferences:[{key:'parks',importance:5}]}));
  assert.equal(res[0].features[0].score,null);
  assert.equal(res[0].matchScore,null);
});
test('rejects undersized units, invalid prices and candidates outside searched area',()=>{
  const out=rankMovaHomes([home('small',1500,1),home('good',1500,2),home('far',1200,2,34.4,-112),
    home('bad',-5,2)],base({minimumBedrooms:2}));
  assert.deepEqual(out.map(x=>x.id),['good']);
});
test('nearest-neighbor comparison uses already available open geographic features',()=>{
  const out=rankMovaHomes([home('a',1200,1)],base({method:'nearest_neighbors'}));
  assert.equal(out[0].matchMethod,'nearest_neighbors');
  assert.ok(out[0].matchScore!==null&&out[0].matchScore>=0);
});
test('RealtyAPI building-level price ranges are NOT inferred as available unit rents',()=>{
  const building=realtyBuilding({listingKey:'ABC123',name:'Sample Court',oneLineAddress:'123 Test Street',
    latitude:33.45,longitude:-112.08,rentRange:'$1,300 - $2,100',bedRange:'1 - 3'});
  assert.ok(building);assert.equal(building.rentRange,'$1,300 - $2,100');
  assert.deepEqual(normalizeRealtyUnits({rentRange:'$1,300 - $2,100'},building,1),[]);
  assert.deepEqual(normalizeRealtyUnits({availabilities:[{rent:'$1,300 - $2,100',beds:1,unitNumber:'2A'}]},building,1),[]);
  const units=normalizeRealtyUnits({availabilities:[{unitNumber:'2A',rent:'$1,450',beds:2,
    availableFrom:'2026-12-01',sqft:980},{unitNumber:'ST',rent:1200,beds:0}]},building,1);
  assert.equal(units.length,1);
  assert.equal(units[0].price,1450);
  assert.equal(units[0].availableDate,'2026-12-01');
  assert.equal(units[0].source,'RealtyAPI');
});
test('real rental provider integration requires explicit opt-in and caps detail credits',()=>{
  const source=readFileSync('src/lib/realtyapi.ts','utf8');
  assert.match(source,/REALTYAPI_KEY/);
  assert.match(source,/REALTYAPI_DETAILS_ENABLED/);
  assert.match(source,/Math\.min\(3/);
  assert.match(source,/details\/availabilities/);
  assert.match(source,/bycoordinates/);
});
test('Find My Mova waits for button click and retains the existing Google map',()=>{
  const source=readFileSync('src/components/Planner.tsx','utf8');
  assert.match(source,/Explore my matches/);
  assert.match(source,/rankSpatialRentals\(allRentals/);
  assert.doesNotMatch(source,/rankMovaHomes\(allRentals/);
  assert.match(source,/rentals=\{displayRentals\}/);
  assert.match(source,/Apartments.com listings/);
  const auto=source.match(/useEffect\(\(\)=>\{if\(!plan\|\|!showPlanning\)return;[^\n]+/);
  assert.ok(auto);assert.doesNotMatch(auto[0],/activeSection==='housing'/);
});
