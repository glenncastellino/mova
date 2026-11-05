import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url),ts=require('typescript');
const sample={searchResults:[
 {listingKey:'B22w35',name:'The Redwood Apartments',address:{streetAddress:'240 E Central Ave',city:'Phoenix',state:'AZ'},
  latitude:33.45,longitude:-112.08,photos:[{url:'https://images.example.org/redwood.jpg'}],
  amenityNames:['Pool','In-unit laundry'],rentRange:'$1,400 - $2,600',
  availableUnits:[
   {unitNumber:'201',bedrooms:2,bathrooms:2,squareFeet:1010,askingRent:'$1,790',availableDate:'2026-12-01'},
   {unitNumber:'102',bedrooms:1,bathrooms:1,squareFeet:700,askingRent:'$1,400'}]},
 {listingKey:'D34f56',name:'North Park Apartments',formattedAddress:'280 E Park Ave, Phoenix, AZ',
  latitude:33.46,longitude:-112.07,priceRange:'$1,550 - $2,100',bedRange:'1-3 beds',
  images:['https://images.example.org/park.jpg']}
]};
function load(path,subs={}){
 const js=ts.transpileModule(readFileSync(path,'utf8'),{compilerOptions:{
  module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 const m={exports:{}};
 new Function('module','exports','require',js)(m,m.exports,id=>{
  if(id in subs)return subs[id];
  return require(id);
 });return m.exports;
}
const bedroom={bedroomIsMatch:(count,choice)=>choice==='studio'?count===0:choice==='4plus'?count>=4:count===Number(choice)};
const api=load('src/lib/apartments-realtyapi.ts',{
 './net':{isCoordinate:(lat,lon)=>Number.isFinite(lat)&&Number.isFinite(lon)&&Math.abs(lat)<=90&&Math.abs(lon)<=180,
  cached:async(_key,_ttl,fn)=>fn(),requestJson:async()=>sample},
 './bedrooms':bedroom
});
test('Apartments adapter produces ONLY real identified unit asking rents, never a property range',()=>{
 const r=api.normalizeApartmentsSearch(sample,'2');
 assert.equal(r.listings.length,1);
 assert.equal(r.listings[0].price,1790);
 assert.equal(r.listings[0].bedrooms,2);
 assert.equal(r.listings[0].unitLabel,'201');
 assert.equal(r.listings[0].propertyName,'The Redwood Apartments');
 assert.equal(r.listings[0].photos[0],'https://images.example.org/redwood.jpg');
 assert.deepEqual(r.listings[0].amenities,['Pool','In-unit laundry']);
 assert.equal(r.listings[0].rentDisclosure,'asking');
 assert.equal(r.listings[0].availableDate,'2026-12-01');
 assert.equal(r.buildings.length,1);
 assert.equal(r.buildings[0].name,'North Park Apartments');
 assert.equal(r.buildings[0].rentRange,'$1,550 - $2,100');
 assert.equal(r.buildings[0].matchesSearch,true);
});
test('Search-only building ranges are never misrepresented as priced units',()=>{
 const r=api.normalizeApartmentsSearch({searchResults:[sample.searchResults[1]]},'2');
 assert.equal(r.listings.length,0);
 assert.equal(r.buildings.length,1);
 assert.equal(r.buildings[0].status,'Building range only');
});
test('Apartments adapter rejects unknown provider schema instead of showing fake zero results',()=>{
 assert.throws(()=>api.normalizeApartmentsSearch({unknown:'layout'},'2'),/Unexpected Apartments.com/);
});
test('Apartments provider uses one request and documents exact bedroom query parameters',async()=>{
 const prev=process.env.REALTYAPI_KEY;process.env.REALTYAPI_KEY='fake-test-key';
 const requests=[];
 try{
  const client=load('src/lib/apartments-realtyapi.ts',{
   './net':{isCoordinate:(lat,lon)=>Number.isFinite(lat)&&Number.isFinite(lon),
    cached:async(_k,_t,fn)=>fn(),requestJson:async(url,headers)=>{requests.push({url,headers});return sample}},
   './bedrooms':bedroom
  });
  const result=await client.fetchApartmentsRealtyListings('Phoenix, AZ','2');
  const u=new URL(requests[0].url);
  assert.equal(requests.length,1,'no surprise billable detail requests');
  assert.equal(u.hostname,'apartments.realtyapi.io');
  assert.equal(u.pathname,'/search/bylocation');
  assert.equal(u.searchParams.get('location'),'Phoenix, AZ');
  assert.equal(u.searchParams.get('bedRange'),'min:2,max:2');
  assert.equal(requests[0].headers['x-realtyapi-key'],'fake-test-key');
  assert.equal(result.listings.length,1);
 }finally{if(prev===undefined)delete process.env.REALTYAPI_KEY;else process.env.REALTYAPI_KEY=prev}
});
test('Premium rent option must not push unaffordable homes above genuinely affordable ones',()=>{
 const p=load('src/lib/planning.ts',{});
 const engine=load('src/lib/spatial-accessibility.ts',{
  './planning':p,'./bedrooms':bedroom
 });
 const mk=(id,price)=>({id,address:id,price,lat:33.45,lon:-112.08,bedrooms:2,bathrooms:2,sqft:900,source:'RealtyAPI',status:'Provider listing'});
 const opts={city:{lat:33.45,lon:-112.08},remote:true,rentTier:'premium',preferences:[],
  minimumBedrooms:2,bedroomChoice:'2',housingLow:1300,housingHigh:1700,
  pois:[],queriedKinds:[],poiCenter:{lat:33.45,lon:-112.08},coverageRadiusKm:0};
 const ranked=engine.rankSpatialRentals([mk('over-budget',2400),mk('within-budget',1500)],opts);
 assert.equal(ranked[0].id,'within-budget');
 assert.ok(ranked[0].spatial.priceScore>ranked[1].spatial.priceScore);
});
test('Apartments.com community cards display source-backed ranges and explain neighborhood ranking',()=>{
 const ui=readFileSync('src/components/SpatialResults.tsx','utf8');
 const planner=readFileSync('src/components/Planner.tsx','utf8');
 const route=readFileSync('src/app/api/rentals/route.ts','utf8');
 assert.match(ui,/function PhotoGallery/);
 assert.match(ui,/Apartment preview/);
 assert.match(ui,/mova-community-card/);
 assert.match(ui,/View on Apartments.com/);
 assert.match(ui,/Why this area\?/);
 assert.match(planner,/mova-recommended-space/);
 assert.doesNotMatch(planner,/setBedroomChoice|rentalSource|measureCommute|Search another way/);
 assert.match(route,/fetchApartmentsRealtyListings/);
 assert.doesNotMatch(route,/fetchZillowRealtyListings/);
});
test('Recommended space depends on household, and remains a starting point',()=>{
 const households=load('src/lib/relocation.ts',{'./planning':load('src/lib/planning.ts',{})});
 const sizes=[{adults:1,children:0,expected:1},{adults:2,children:0,expected:1},
  {adults:2,children:2,expected:2},{adults:4,children:4,expected:4}];
 for(const h of sizes)assert.equal(households.bedroomsSuggested({adults:h.adults,children:h.children}),h.expected);
 const planner=readFileSync('src/components/Planner.tsx','utf8');
 assert.match(planner,/suggestedBedroomChoice\(bedroomsSuggested\(plan\?\.household\|\|household\)\)/);
});
test('User preference change never triggers the old paid matrix route',()=>{
 const planner=readFileSync('src/components/Planner.tsx','utf8');
 assert.doesNotMatch(planner,/api\/spatial\/commutes|measureCommute|Use driving time/);
 assert.match(planner,/dataJson<GoogleSpatialResult>\('\/api\/spatial\/places'/);
});
