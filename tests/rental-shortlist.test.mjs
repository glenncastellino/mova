import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url),ts=require('typescript');
function load(path){
 const js=ts.transpileModule(readFileSync(path,'utf8'),{
  compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 const module={exports:{}};
 new Function('module','exports','require',js)(module,module.exports,require);
 return module.exports;
}
const shortlist=load('src/lib/rental-shortlist.ts');
const base={
 id:'apartments:123',name:'Willow Apartments',address:'123 Market St, Phoenix, AZ',
 lat:33.445,lon:-112.078,bedRange:'1-3 beds',rentRange:'$1,500 - $2,200',
 url:'https://www.apartments.com/willow-phoenix-az/abcd/',source:'RealtyAPI',status:'Building range only'
};
test('Shortlist uses only city-scoped user-saved properties and preserves their provider links',()=>{
 const item=shortlist.fromBuilding(base,'Phoenix, AZ');
 assert.equal(item.cityKey,'Phoenix, AZ');
 assert.equal(item.name,base.name);
 assert.equal(item.priceLabel,base.rentRange);
 assert.equal(item.url,base.url);
 const saved=shortlist.toggleShortlist([],item);
 assert.equal(saved.length,1);
 assert.deepEqual(shortlist.toggleShortlist(saved,item),[]);
 const another={...item,cityKey:'Austin, TX'};
 assert.equal(shortlist.toggleShortlist(saved,another).length,2);
 const loaded=shortlist.normalizeShortlist([...saved,another]);
 assert.equal(loaded.filter(x=>x.cityKey==='Phoenix, AZ').length,1);
 assert.equal(loaded.filter(x=>x.cityKey==='Austin, TX').length,1);
});
test('Shortlist validator rejects bad coordinates, unsafe listing URLs and duplicate IDs',()=>{
 const valid=shortlist.fromBuilding(base,'Phoenix, AZ');
 const cleaned=shortlist.normalizeShortlist([valid,valid,{...valid,id:'evil',lat:Infinity},
  {...valid,id:'web',url:'javascript:alert(1)'},{...valid,id:'other',url:'https://zillow.com/'}]);
 assert.equal(cleaned.length,3);
 assert.equal(cleaned.find(x=>x.id==='web').url,undefined);
 assert.equal(cleaned.find(x=>x.id==='other').url,undefined);
 assert.equal(shortlist.apartmentUrl('https://apartments.com/abc'),'https://apartments.com/abc');
 assert.equal(shortlist.apartmentUrl('https://notapartments.com/abc'),undefined);
 const direct=shortlist.providerHandoff('Willow Apartments','123 Market St, Phoenix, AZ',base.url);
 assert.equal(direct.exact,true);assert.equal(direct.url,base.url);
 const search=shortlist.providerHandoff('Willow Apartments','123 Market St, Phoenix, AZ',undefined);
 assert.equal(search.exact,false);
 assert.ok(search.url.startsWith('https://www.google.com/search?q='));
 assert.match(decodeURIComponent(search.url),/site:apartments\.com Willow Apartments/);
});
test('Rental map hides amenity markers, allows scrolling and recovers after tab resume',()=>{
 const map=readFileSync('src/components/GoogleMap.tsx','utf8');
 assert.match(map,/if\(!rentalMode\)/,'Nearby markers must be gated to non-rental maps');
 assert.match(map,/rentalMode\?'greedy':'cooperative'/);
 assert.match(map,/clickableIcons:!rentalMode/);
 assert.match(map,/__movaGooglePromise=undefined/);
 assert.match(map,/visibilitychange/);
 assert.match(map,/ResizeObserver/);
 assert.match(map,/setAttempt\(v=>v\+1\)/);
 assert.match(map,/Retry map/);
 assert.match(map,/const home=rentals.find\(r=>r.id===selected\)\|\|buildings.find/);
});
test('Nearby waits for an explicit shortlist choice before requesting location data',()=>{
 const p=readFileSync('src/components/Planner.tsx','utf8');
 assert.match(p,/const nearbyApartment=shortlist.find/);
 assert.match(p,/const nearbyCenter=nearbyApartment\?/);
 assert.match(p,/if\(!nearbyCenter\|\|!showPlanning\|\|activeSection!=='local'\)/);
 assert.match(p,/mova-nearby-shortlist-list/);
 assert.match(p,/setNearbyApartmentId\(apt.id\)/);
 assert.match(p,/mova-nearby-apartment-chip/);
 assert.match(p,/aria-pressed=\{nearbyApartmentId===apt.id\}/);
 assert.doesNotMatch(p.slice(p.indexOf("activeSection==='local'"),p.indexOf("activeSection==='money'")),/mova-nearby-choice-index/);
 assert.match(p,/rentalMode rentals=\{displayRentals\}/);
 assert.match(p,/places=\{RENTAL_MAP_PLACES\} spatialPois=\{RENTAL_MAP_POIS\}/);
 assert.doesNotMatch(p,/Show nearby place categories on map|mapSpatialPois/);
});
