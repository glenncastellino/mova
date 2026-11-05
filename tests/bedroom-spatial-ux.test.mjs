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
 const m={exports:{}};cache.set(path,m.exports);
 new Function('module','exports','require',js)(m,m.exports,id=>{
  if(id==='./planning')return load('src/lib/planning.ts');
  if(id==='./bedrooms')return load('src/lib/bedrooms.ts');
  if(id==='./net')return {cached:async(_key,_ttl,fn)=>fn(),isCoordinate:()=>true,requestJson:async()=>({})};
  return require(id);
 });
 return m.exports;
}
const {BEDROOM_CHOICES,bedroomIsMatch,bedroomMode,minBedrooms,suggestedBedroomChoice,bedroomLabel,reportedBuildingBedrooms}=load('src/lib/bedrooms.ts');
const {rankSpatialRentals,rankSpatialBuildings}=load('src/lib/spatial-accessibility.ts');
const home=(id,bedrooms,lat=42.36,lon=-71.06)=>({id,address:'Test '+id,price:2100,bedrooms,lat,lon,bathrooms:1,sqft:900,source:'RealtyAPI'});
const options=(overrides={})=>({
 city:{lat:42.36,lon:-71.06},office:{lat:42.361,lon:-71.061},
 remote:false,rentTier:'mid_market',preferences:[{key:'grocery',importance:5},{key:'food',importance:4},{key:'commute',importance:3}],
 minimumBedrooms:1,bedroomChoice:'2',housingLow:1500,housingHigh:2500,
 pois:[],queriedKinds:[],poiCenter:{lat:42.36,lon:-71.06},coverageRadiusKm:0,googleCoverage:[],...overrides
});
test('Zillow studio strings and bedroom labels parse into exact room counts',()=>{
 const {parseBedrooms}=load('src/lib/zillow-realtyapi.ts');
 assert.equal(parseBedrooms('Studio'),0);
 assert.equal(parseBedrooms('0 bd'),0);
 assert.equal(parseBedrooms('2 beds'),2);
 assert.equal(parseBedrooms('4 bedrooms'),4);
 assert.equal(parseBedrooms(3),3);
 assert.equal(parseBedrooms('No bedrooms reported'),null);
});
test('bedroom selector has studio, 1, 2, 3, and clearly labeled 4+ option',()=>{
 assert.deepEqual(BEDROOM_CHOICES.map(x=>x.key),['studio','1','2','3','4plus']);
 assert.equal(minBedrooms('studio'),0);
 assert.equal(minBedrooms('4plus'),4);
 assert.equal(bedroomMode('4plus'),'minimum');
 assert.equal(bedroomMode('3'),'exact');
 assert.equal(suggestedBedroomChoice(2),'2');
 assert.equal(bedroomLabel(0),'Studio');
});
test('building bedroom metadata must report one unambiguous exact count',()=>{
 assert.equal(reportedBuildingBedrooms('2 bedrooms'),2);
 assert.equal(reportedBuildingBedrooms('Studio'),null);
 assert.equal(reportedBuildingBedrooms('1 bedroom'),1);
 assert.equal(reportedBuildingBedrooms('1 - 3 bedrooms'),null);
 assert.equal(reportedBuildingBedrooms('Bedrooms not displayed'),null);
 assert.equal(bedroomIsMatch(reportedBuildingBedrooms('2 bedrooms'),'2'),true);
 assert.equal(bedroomIsMatch(reportedBuildingBedrooms('3 bedrooms'),'2'),false);
});
test('exact user bedroom choices do not silently include larger units or unknown beds',()=>{
 assert.equal(bedroomIsMatch(0,'studio'),true);
 assert.equal(bedroomIsMatch(1,'studio'),false);
 assert.equal(bedroomIsMatch(2,'2'),true);
 assert.equal(bedroomIsMatch(3,'2'),false);
 assert.equal(bedroomIsMatch(null,'2'),false);
 assert.equal(bedroomIsMatch(4,'4plus'),true);
 assert.equal(bedroomIsMatch(5,'4plus'),true);
 assert.equal(bedroomIsMatch(3,'4plus'),false);
});
test('spatial ranking respects bedroom choice even for manually entered homes',()=>{
 const all=[home('studio',0),home('one',1),home('two',2),home('three',3),home('four',4),home('five',5)];
 assert.deepEqual(rankSpatialRentals(all,options({bedroomChoice:'studio',minimumBedrooms:0})).map(x=>x.id),['studio']);
 assert.deepEqual(rankSpatialRentals(all,options({bedroomChoice:'2'})).map(x=>x.id),['two']);
 assert.deepEqual(rankSpatialRentals(all,options({bedroomChoice:'4plus',minimumBedrooms:4})).map(x=>x.id),['four','five']);
});
test('no location evidence does not silently score commute as full neighborhood suitability',()=>{
 const r=rankSpatialRentals([home('two',2)],options())[0];
 assert.equal(r.spatial.overall,null);
 assert.equal(r.spatial.status,'price_only');
 assert.ok(r.spatial.metrics.find(x=>x.key==='commute').score!==null);
 assert.equal(r.spatial.metrics.find(x=>x.key==='grocery').score,null);
});
test('observed Google grocery data supplies true spatial category evidence even outside query zone',()=>{
 const poi={id:'grocery_1',kind:'grocery',lat:42.3601,lon:-71.0601,source:'Google Places'};
 const r=rankSpatialRentals([home('two',2)],options({pois:[poi]}))[0];
 assert.ok(r.spatial.metrics.find(x=>x.key==='grocery').score>0);
 assert.ok(r.spatial.overall!==null);
 assert.ok(r.spatial.confidence>0);
 assert.ok(r.spatial.confidence<1);
});
test('partial Google coverage is shrunk toward neutral instead of masquerading as fully measured',()=>{
 const place={id:'g1',kind:'grocery',lat:42.36001,lon:-71.06,source:'Google Places'};
 const p=options({pois:[place],preferences:[{key:'grocery',importance:5},{key:'food',importance:4}]});
 const rank=rankSpatialRentals([home('two',2)],p)[0].spatial;
 assert.ok(rank.overall!==null);
 assert.ok(rank.confidence<1);
 assert.ok(rank.overall<100);
 assert.equal(rank.metrics.find(m=>m.key==='food').score,null);
});
test('real observed Google places near the home change ordering by selected category',()=>{
 const a=home('grocery',2,42.36,-71.06),b=home('park',2,42.42,-71.10);
 const pois=[{id:'g',kind:'grocery',lat:a.lat,lon:a.lon,source:'Google Places'},
  {id:'p',kind:'parks',lat:b.lat,lon:b.lon,source:'Google Places'}];
 const grocery=rankSpatialRentals([b,a],options({pois,preferences:[{key:'grocery',importance:5}]}));
 const parks=rankSpatialRentals([a,b],options({pois,preferences:[{key:'parks',importance:5}]}));
 assert.equal(grocery[0].id,'grocery');
 assert.equal(parks[0].id,'park');
});
test('unpriced leads cannot bypass the same bedroom selection as priced homes',()=>{
 const base={id:'b',name:'Candidate',address:'Example',lat:42.36,lon:-71.06,
  rentRange:'Price not shown',source:'RealtyAPI',status:'Building range only'};
 const records=[{...base,id:'two',bedRange:'2 bedrooms'},
  {...base,id:'three',bedRange:'3 bedrooms'},
  {...base,id:'unknown',bedRange:'Bedrooms not displayed'},
  {...base,id:'range',bedRange:'1 - 3 bedrooms'}];
 assert.deepEqual(rankSpatialBuildings(records,options()).map(x=>x.id),['two']);
 assert.deepEqual(rankSpatialBuildings(records,options({bedroomChoice:'3'})).map(x=>x.id),['three']);
 assert.deepEqual(rankSpatialBuildings(records,options({bedroomChoice:'studio'})).map(x=>x.id),[]);
});
test('unpriced Zillow buildings do not claim a verified match from office-only data',()=>{
 const b={id:'b1',name:'Home',address:'Test',lat:42.36,lon:-71.06,rentRange:'Price not shown',
  bedRange:'2 bedrooms',source:'RealtyAPI',status:'Building range only'};
 const ranked=rankSpatialBuildings([b],options());
 assert.equal(ranked[0].spatial.overall,null);
});
test('Zillow AI prompt handles studio and 4+ bedrooms without inventing a price ceiling',()=>{
 const s=readFileSync('src/lib/zillow-realtyapi.ts','utf8');
 assert.match(s,/studio apartments for rent in/);
 assert.match(s,/4 or more bedroom homes for rent in/);
 const route=readFileSync('src/app/api/rentals/route.ts','utf8');
 assert.match(route,/bedroomIsMatch/);
 assert.match(route,/excludedBedroomChoice/);
 assert.match(route,/reportedBuildingBedrooms\(b.bedRange\)/);
 assert.match(route,/matchesBuildings\.length/);
 assert.doesNotMatch(route,/haversine\(/);
});
test('rental page starts with bedrooms, keeps advanced diagnostics hidden and removes Location only badge',()=>{
 const planner=readFileSync('src/components/Planner.tsx','utf8');
 const bedroom=readFileSync('src/components/BedroomPicker.tsx','utf8');
 const cards=readFileSync('src/components/SpatialResults.tsx','utf8');
 assert.ok(planner.indexOf('<BedroomPicker')<planner.indexOf('<RentalPreferences'));
 assert.match(planner,/bedroomChoice:choice/);
 assert.match(planner,/mova-search-technical/);
 assert.doesNotMatch(planner,/Ranking method <select/);
 assert.match(bedroom,/aria-pressed=\{value===item.key\}/);
 assert.doesNotMatch(cards,/Location only/);
 assert.match(cards,/Mova Match/);
 assert.match(cards,/Why this home\?/);
 assert.match(cards,/View Zillow details/);
 assert.match(cards,/Price and unit availability need verification/);
});
