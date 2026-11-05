import assert from 'node:assert/strict';
import {chromium} from 'playwright';

const base=process.env.MOVA_BASE_URL||'http://127.0.0.1:3000';
const city={label:'Los Angeles, CA, USA',city:'Los Angeles',region:'California',regionCode:'CA',countryCode:'US',lat:34.0522,lon:-118.2437};
const plan={city,workMode:'remote',salary:90000,startDate:'2026-12-10',arrival:'2026-12-07',household:{adults:1,children:0}};
const home=(id,address,bedrooms,lat,lon)=>({
 id,address,bedrooms,lat,lon,price:2400,bathrooms:1,sqft:850,source:'RealtyAPI',
 status:'Zillow rental listing',url:'https://www.zillow.com/homedetails/'+id
});
const homes=[
 home('grocery','Alpha Grocery Home',2,34.055,-118.24),
 home('parks','Beta Park Home',2,34.095,-118.29),
 home('studio','Studio Avenue Home',0,34.06,-118.245),
 home('one','One Bedroom Home',1,34.07,-118.24),
 home('three','Three Bedroom Home',3,34.05,-118.23),
 home('four','Four Bedroom Home',4,34.05,-118.25)
];
const building=(id,bedRange)=>({
 id,name:id==='b2'?'Two Bed Community':'Three Bed Community',
 address:'123 Example Road, Los Angeles, CA',lat:34.051,lon:-118.239,
 bedRange,rentRange:'Price not displayed',source:'RealtyAPI',status:'Building range only',
 url:'https://www.zillow.com/homedetails/'+id
});
const buildings=[building('b2','2 bedrooms'),building('b3','3 bedrooms')];
const observed={
 grocery:[{id:'grocery-alpha',kind:'grocery',lat:34.0552,lon:-118.2399,name:'Grocery near Alpha'}],
 parks:[{id:'park-beta',kind:'parks',lat:34.0952,lon:-118.2899,name:'Park near Beta'}]
};
const errors=[];
const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
try{
 const page=await browser.newPage({viewport:{width:1280,height:850}});
 page.on('pageerror',error=>errors.push(String(error)));
 await page.addInitScript(saved=>localStorage.setItem('mova-v03',JSON.stringify(saved)),{plan});
 await page.route(url=>url.pathname==='/api/city-photo',r=>r.fulfill({status:200,contentType:'application/json',body:'{"photo":null}'}));
 await page.route(url=>url.pathname==='/api/rentals',r=>{
  if(r.request().url().includes('status=1'))return r.fulfill({status:200,contentType:'application/json',body:'{"source":"RealtyAPI","configured":true}'});
  const body={status:'live',provider:'Zillow',source:'RealtyAPI',listings:homes,buildings,
   unmapped:[],diagnostics:{providerCount:8,matched:8,unmapped:0,excludedForSale:0,excludedTooFewBeds:0,excludedNoAddress:0,duplicates:0},
   notice:'Test fixtures for browser interaction only'};
  return r.fulfill({status:200,contentType:'application/json',body:JSON.stringify(body)});
 });
 await page.route(url=>url.pathname==='/api/spatial/places',async r=>{
  if(r.request().method()!=='POST')return r.fulfill({status:200,contentType:'application/json',body:'{"configured":true}'});
  const request=r.request().postDataJSON();
  const kinds=Array.isArray(request.kinds)?request.kinds:[];
  const pois=kinds.flatMap(kind=>observed[kind]||[]);
  const coverage=kinds.map(kind=>({kind,center:city,radiusKm:15,returned:(observed[kind]||[]).length,limited:false}));
  const response={status:'live',source:'Google Places (New)',pois,coverage,requested:kinds.length,
   succeeded:kinds.length,failed:0,centers:1,categories:kinds,notice:'Controlled browser test data'};
  return r.fulfill({status:200,contentType:'application/json',body:JSON.stringify(response)});
 });
 await page.goto(base,{waitUntil:'domcontentloaded',timeout:60000});
 await page.getByRole('button',{name:'Resume my plan'}).click({timeout:20000});
 await page.locator('.results-sidebar button').filter({hasText:'Rentals'}).click();
 await page.locator('.mova-bedroom-option').filter({hasText:'2 beds'}).click();
 await page.locator('.rental-priority-reset').click();
 await page.locator('.rental-priority-chips button').filter({hasText:'Groceries'}).click();
 const search=async()=>{
  await page.getByRole('button',{name:'Find matching homes'}).click();
  await page.locator('.mova-search-status').waitFor({state:'hidden',timeout:90000});
 };
 const names=()=>page.locator('.spatial-rental-card h3').allTextContents();
 await search();
 assert.deepEqual(await names(),['Alpha Grocery Home','Beta Park Home'],'Grocery priority must rank nearby grocery first');
 assert.equal(await page.locator('.spatial-rental-card .mova-rental-gallery').count(),2,'Each priced card has a truthful photo or empty-state container');
 assert.match(await page.locator('.spatial-rental-card').first().innerText(),/Advertised rent · other fees may apply/);
 assert.equal(await page.getByRole('button',{name:/Apartments.com community details/}).count(),1,'User can choose a second provider');
 const leads=page.locator('.spatial-building-section');
 if(await leads.getAttribute('open')===null)await leads.locator('summary').click();
 assert.equal(await leads.locator('.spatial-building-card').count(),1,'Only 2-bed unpriced leads should pass bedroom filter');
 assert.match(await leads.innerText(),/Two Bed Community/);
 assert.doesNotMatch(await leads.innerText(),/Three Bed Community/);
 await page.locator('.rental-priority-reset').click();
 await page.locator('.rental-priority-chips button').filter({hasText:'Parks'}).click();
 await search();
 assert.deepEqual(await names(),['Beta Park Home','Alpha Grocery Home'],'Park priority must change ranking based on observed place locations');
 for(const [choice,expected] of [
  ['Studio','Studio Avenue Home'],
  ['1 bed','One Bedroom Home'],
  ['3 beds','Three Bedroom Home'],
  ['Other · 4+ beds','Four Bedroom Home']
 ]){
  await page.locator('.mova-bedroom-option').filter({hasText:choice}).click();
  await search();
  assert.deepEqual(await names(),[expected],choice+' must show only matching bedroom size');
 }
 await page.setViewportSize({width:390,height:844});
 assert.equal(await page.locator('.mova-bedroom-option').count(),5,'Mobile needs all 5 bedroom options');
 const overflow=await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth);
 assert.ok(overflow<=12,'Mobile horizontal overflow: '+overflow+'px');
 assert.deepEqual(errors,[],'No uncaught browser JavaScript exceptions allowed');
 console.log('PASS: production UI, selected bedroom filters, unpriced lead sizes, preference-responsive ranking, mobile width');
}finally{await browser.close()}
