import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url),ts=require('typescript');
const cache=new Map();
function load(path){
 if(cache.has(path))return cache.get(path);
 const js=ts.transpileModule(readFileSync(path,'utf8'),{compilerOptions:{
  module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 const module={exports:{}};cache.set(path,module.exports);
 new Function('module','exports','require',js)(module,module.exports,id=>{
  if(id==='./planning')return load('src/lib/planning.ts');
  if(id==='./bedrooms')return load('src/lib/bedrooms.ts');
  return require(id);
 });return module.exports;
}
const {rankSpatialRentals,rankSpatialBuildings,decayAccessibility,dedupeSpatialPois,SPATIAL_CATEGORIES}=load('src/lib/spatial-accessibility.ts');
const home=(id,lat,lon,price=1800)=>({id,address:id+' Street',lat,lon,price,bedrooms:2,
 bathrooms:1,sqft:900,source:'RealtyAPI',status:'Zillow rental listing'});
const poi=(id,kind,lat,lon,source='Google Places')=>({id,kind,lat,lon,source});
const origin={lat:33.45,lon:-112.08};
const options=(overrides={})=>({
 city:origin,office:origin,remote:false,rentTier:'mid_market',
 preferences:[{key:'grocery',importance:5},{key:'commute',importance:4}],
 housingLow:1300,housingHigh:2200,minimumBedrooms:2,
 pois:[poi('g1','grocery',33.4502,-112.0802),poi('g2','grocery',33.4507,-112.081)],
 queriedKinds:['grocery'],poiCenter:origin,coverageRadiusKm:16,...overrides
});
test('distance-decay accessibility gives higher utility to multiple close amenities and saturates',()=>{
 assert.ok(decayAccessibility([.2,.4],1.5,4)>decayAccessibility([2.8],1.5,4));
 assert.ok(decayAccessibility([.2,.4,1],1.5,4)<100);
 assert.equal(decayAccessibility([],1.5,4),0);
});
test('real coordinates and grocery priority rank walkable home above far apartment with equal price',()=>{
 const found=rankSpatialRentals([home('close',33.4501,-112.0801),home('far',33.52,-112.03)],
  options({preferences:[{key:'grocery',importance:5}]}));
 assert.equal(found[0].id,'close');
 assert.ok(found[0].spatial.overall>found[1].spatial.overall);
 assert.equal(found[0].spatial.metrics[0].key,'grocery');
 assert.equal(found[0].spatial.metrics[0].importance,5);
 assert.ok(found[0].spatial.metrics[0].count>=1);
});
test('workplace proximity changes ranking with commute-only preference',()=>{
 const found=rankSpatialRentals([home('close',33.4501,-112.0801),home('far',33.51,-112.04)],
  options({preferences:[{key:'commute',importance:5}],pois:[],queriedKinds:[]}));
 assert.equal(found[0].id,'close');
 assert.ok(found[0].spatial.metrics[0].nearestKm<found[1].spatial.metrics[0].nearestKm);
 assert.equal(found[0].spatial.metrics[0].source,'Straight-line proxy');
});
test('changing user priorities can flip the selected top home',()=>{
 const a=home('groceries',33.4501,-112.0801),b=home('parks',33.49,-112.02);
 const pois=[poi('g','grocery',a.lat,a.lon),poi('p','parks',b.lat,b.lon)];
 const grocery=rankSpatialRentals([a,b],options({remote:true,office:undefined,pois,queriedKinds:['grocery','parks'],
  preferences:[{key:'grocery',importance:5}]}));
 const parks=rankSpatialRentals([a,b],options({remote:true,office:undefined,pois,queriedKinds:['grocery','parks'],
  preferences:[{key:'parks',importance:5}]}));
 assert.equal(grocery[0].id,'groceries');assert.equal(parks[0].id,'parks');
});
test('category without mapped coverage remains unknown rather than zero',()=>{
 const found=rankSpatialRentals([home('a',33.45,-112.08)],
  options({preferences:[{key:'shopping',importance:5}],queriedKinds:[],pois:[]}));
 assert.equal(found[0].spatial.metrics[0].score,null);
 assert.equal(found[0].spatial.confidence,0);
 assert.equal(found[0].spatial.status,'price_only');
 assert.equal(found[0].spatial.overall,null,'missing spatial features cannot produce a spatial score');
});
test('home outside POI search region remains discoverable without fabricated accessibility',()=>{
 const far=home('uncovered',33.75,-112.08,1750);
 const found=rankSpatialRentals([far],options({coverageRadiusKm:12,preferences:[{key:'grocery',importance:5}]}));
 assert.equal(found.length,1);
 assert.equal(found[0].spatial.metrics[0].score,null);
 assert.equal(found[0].spatial.status,'price_only');
});
test('when a category was queried successfully, no nearby places yields real zero within coverage',()=>{
 const found=rankSpatialRentals([home('a',33.45,-112.08)],
  options({preferences:[{key:'grocery',importance:5}],pois:[],queriedKinds:['grocery']}));
 assert.equal(found[0].spatial.metrics[0].score,0);
 assert.equal(found[0].spatial.metrics[0].count,0);
});
test('bedrooms and invalid location are respected without losing eligible Zillow homes',()=>{
 const tooSmall={...home('small',33.45,-112.08),bedrooms:1};
 const invalid=home('invalid',90.2,-112.08);
 assert.deepEqual(rankSpatialRentals([tooSmall,invalid,home('fine',33.45,-112.08)],options()).map(x=>x.id),['fine']);
});
test('Google duplicate Place IDs are counted once across search neighborhoods',()=>{
 const deduped=dedupeSpatialPois([poi('Google-01','grocery',33.4501,-112.0801),
  poi('Google-01','grocery',33.45011,-112.08012),
  poi('Other-01','food',33.4501,-112.0801)]);
 assert.equal(deduped.length,2);
 assert.equal(deduped.find(x=>x.kind==='grocery').source,'Google Places');
});
test('unpriced Zillow buildings get location scores but no fake price-fit scores',()=>{
 const buildings=[{id:'b1',name:'Community A',address:'A Ave',lat:33.45,lon:-112.08,
  rentRange:'Price not displayed',bedRange:'2 beds',source:'RealtyAPI',status:'Building range only'}];
 const found=rankSpatialBuildings(buildings,options({preferences:[{key:'grocery',importance:5}]}));
 assert.equal(found.length,1);assert.equal(found[0].spatial.priceScore,null);
 assert.ok(found[0].spatial.overall>0);
});
test('shopping malls is an explicit spatial category with a distinct color',()=>{
 assert.ok(SPATIAL_CATEGORIES.shopping.color);
 const prefs=readFileSync('src/lib/rental-preferences.ts','utf8');
 assert.match(prefs,/key:'shopping'/);
});
test('production Rentals integrates spatial ranking, a mapped POI API and visual score breakdowns',()=>{
 const planner=readFileSync('src/components/Planner.tsx','utf8');
 const map=readFileSync('src/components/GoogleMap.tsx','utf8');
 const cards=readFileSync('src/components/SpatialResults.tsx','utf8');
 assert.match(planner,/rankSpatialRentals\(allRentals/);
 assert.match(planner,/rankSpatialBuildings\(marketBuildings/);
 assert.match(planner,/\/api\/spatial\/places/);
 assert.match(planner,/dedupeSpatialPois/);
 assert.match(map,/spatialPois\.slice/);
 assert.match(cards,/Why this home\?/);
 assert.match(cards,/score\.metrics\.map/);
});
