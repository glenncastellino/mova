import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
const require=createRequire(import.meta.url),ts=require('typescript');
const source=readFileSync('src/lib/zillow-realtyapi.ts','utf8');
const sample={
 searchResults:[
  {property:{zpid:111,address:{streetAddress:'123 Example Street',city:'Los Angeles',state:'CA',zipcode:'90001'},latitude:33.96,longitude:-118.25,
    bedrooms:2,bathrooms:1,livingArea:850,price:{value:2495},listing:{listingStatus:'forRent'},detailUrl:'https://www.zillow.com/homedetails/example/111_zpid/'}},
  {property:{zpid:222,address:{streetAddress:'45 Sale Way',city:'Los Angeles',state:'CA'},latitude:33.97,longitude:-118.2,
    bedrooms:2,bathrooms:2,price:{value:750000},estimates:{rentZestimate:3200},listing:{listingStatus:'forSale'}}},
  {property:{zpid:333,address:{streetAddress:'987 Missing Price Rd',city:'Los Angeles',state:'CA'},latitude:33.99,longitude:-118.3,
    bedrooms:3,listing:{listingStatus:'forRent'}}},
  {property:{zpid:444,address:{streetAddress:'11 Studio Lane',city:'Los Angeles',state:'CA'},latitude:33.99,longitude:-118.3,
    bedrooms:0,price:{value:1800},listing:{listingStatus:'forRent'}}},
  {property:{zpid:555,address:{streetAddress:'No Geo Home',city:'Los Angeles',state:'CA'},bedrooms:2,price:{value:2700},listing:{listingStatus:'forRent'}}}
 ]};
function load(overrides={}){
 const js=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 const m={exports:{}};
 new Function('module','exports','require',js)(m,m.exports,id=>{
  if(id==='./net')return {isCoordinate:(lat,lon)=>Number.isFinite(lat)&&Number.isFinite(lon)&&Math.abs(lat)<=90&&Math.abs(lon)<=180,
   cached:async(_key,_ttl,fn)=>await fn(),requestJson:async()=>sample,...overrides};
  return require(id);
 });return m.exports;
}
test('parses nested Zillow property records into correctly priced rental listings and discovery leads',()=>{
 const data=load().normalizeZillowSearch(sample,2);
 assert.equal(data.listings.length,1);
 assert.equal(data.buildings.length,1);
 assert.equal(data.searchCount,5);
 assert.equal(data.listings[0].price,2495);
 assert.equal(data.listings[0].bedrooms,2);
 assert.equal(data.listings[0].source,'RealtyAPI');
 assert.match(data.listings[0].address,/Example Street/);
 assert.match(data.listings[0].url,/zillow\.com/);
 assert.equal(data.buildings[0].rentRange,'Price not displayed');
});
test('does not show For Sale listings or Zillow rent estimates as monthly asking prices',()=>{
 const result=load().normalizeZillowSearch(sample,0);
 assert.ok(result.listings.every(x=>x.id!=='zillow:222'));
 assert.ok(result.buildings.every(x=>x.id!=='zillow:222'));
});
test('rejects unrecognized provider response schema rather than reporting fictitious zero results',async()=>{
 const old=process.env.REALTYAPI_KEY;process.env.REALTYAPI_KEY='test-key-placeholder';
 try{
  const {fetchZillowRealtyListings}=load({requestJson:async()=>({unrelated:'response'})});
  await assert.rejects(()=>fetchZillowRealtyListings({location:'Los Angeles, CA',lat:33.96,lon:-118.25,minimumBedrooms:2,maxRent:3000}),/Unexpected Zillow/);
 }finally{if(old===undefined)delete process.env.REALTYAPI_KEY;else process.env.REALTYAPI_KEY=old;}
});
test('builds a rental-only AI prompt using saved bedroom, price guidance and destination',()=>{
 const {makeZillowAiPrompt}=load();
 const prompt=makeZillowAiPrompt({location:'Los Angeles, CA',minimumBedrooms:2,maxRent:2700});
 assert.equal(prompt,'2 bedroom homes for rent in Los Angeles, CA');
 assert.match(prompt,/homes for rent/);
 assert.match(prompt,/Los Angeles, CA/);
 assert.doesNotMatch(prompt,/2700/);
 assert.doesNotMatch(prompt,/Zestimate/i);
});
test('AI provider search spends one call and reuses existing RealtyAPI secret',async()=>{
 const old=process.env.REALTYAPI_KEY;process.env.REALTYAPI_KEY='test-key-placeholder';
 const calls=[];
 try{
  const {fetchZillowRealtyListings}=load({requestJson:async(url,headers)=>{
   calls.push({url,headers});return sample;
  }});
  const r=await fetchZillowRealtyListings({location:'Los Angeles, CA',lat:33.96,lon:-118.25,minimumBedrooms:2,maxRent:2700});
  assert.equal(calls.length,1);
  assert.ok(calls[0].url.startsWith('https://zillow.realtyapi.io/search/byaiprompt?'));
  const u=new URL(calls[0].url);
  assert.match(u.searchParams.get('ai_search_prompt'),/homes for rent/);
  assert.equal(u.searchParams.get('page'),'1');
  assert.equal(calls[0].headers['x-realtyapi-key'],'test-key-placeholder');
  assert.equal(r.searchMode,'ai');assert.equal(r.provider,'Zillow');
 }finally{if(old===undefined)delete process.env.REALTYAPI_KEY;else process.env.REALTYAPI_KEY=old;}
});
test('coordinates mode calls Zillow /search/bycoordinates with For_Rent, but never makes a fallback request',async()=>{
 const old=process.env.REALTYAPI_KEY;process.env.REALTYAPI_KEY='test-key-placeholder';
 const urls=[];
 try{
  const {fetchZillowRealtyListings}=load({requestJson:async(url)=>{urls.push(url);return sample;}});
  await fetchZillowRealtyListings({location:'Los Angeles, CA',lat:33.96,lon:-118.25,minimumBedrooms:2,maxRent:2600,mode:'coordinates'});
  assert.equal(urls.length,1);
  const u=new URL(urls[0]);
  assert.equal(u.pathname,'/search/bycoordinates');
  assert.equal(u.searchParams.get('listingStatus'),'For_Rent');
  assert.equal(u.searchParams.get('radius'),'20');
 }finally{if(old===undefined)delete process.env.REALTYAPI_KEY;else process.env.REALTYAPI_KEY=old;}
});
test('MOVA Rentals API sources only Apartments.com and keeps provider secret secure',()=>{
 const route=readFileSync('src/app/api/rentals/route.ts','utf8');
 assert.match(route,/fetchApartmentsRealtyListings/);
 assert.match(route,/provider:'Apartments.com'/);
 assert.match(route,/p.get\('status'\)==='1'/);
 assert.doesNotMatch(route,/fetchZillowRealtyListings|fetchRealtyListings\(|api\.rentcast\.io/);
 const ui=readFileSync('src/components/Planner.tsx','utf8');
 assert.match(ui,/Apartments.com/);
 assert.doesNotMatch(ui,/Zillow via RealtyAPI|Search another way/);
});
test('Zillow listing prices can be used beyond the Google Places scoring circle',()=>{
 const engine=readFileSync('src/lib/mova-match.ts','utf8');
 assert.match(engine,/haversine\(r,opts.city\)<=60/);
 assert.match(engine,/placeEligible=opts.placeDataAvailable/);
});
