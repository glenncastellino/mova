import assert from 'node:assert/strict';
import {chromium} from 'playwright';

const base=process.env.MOVA_BASE_URL||'http://127.0.0.1:3000';
const city={label:'Los Angeles, CA, USA',city:'Los Angeles',region:'California',regionCode:'CA',countryCode:'US',lat:34.0522,lon:-118.2437};
const plan={city,workMode:'remote',salary:90000,startDate:'2026-12-10',arrival:'2026-12-07',household:{adults:1,children:0}};
const building=(id,name,lat,lon)=>({
 id,name,address:name+', Los Angeles, CA',lat,lon,
 bedRange:'1-3 beds',rentRange:'$1,450 - $2,350',source:'RealtyAPI',status:'Building range only',
 matchesSearch:true,providerName:'Apartments.com',amenities:['Pool','Laundry'],
 url:'https://www.apartments.com/'+id
});
const buildings=[
 building('grocery','The Marketside Apartments',34.055,-118.24),
 building('parks','The Parkside Apartments',34.095,-118.29)
];
const listings=[{id:'unit-one',propertyName:'One Bedroom Place',address:'West LA, Los Angeles, CA',
 lat:34.075,lon:-118.25,price:1850,bedrooms:1,bathrooms:1,sqft:730,source:'RealtyAPI',
 providerName:'Apartments.com',rentDisclosure:'asking',url:'https://www.apartments.com/one-bedroom'}];
const observed={
 grocery:[{id:'grocery-alpha',kind:'grocery',lat:34.0552,lon:-118.2399,name:'Grocery near Market'}],
 parks:[{id:'park-beta',kind:'parks',lat:34.0952,lon:-118.2899,name:'Park near Parkside'}]
};
const errors=[];
const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
try{
 const page=await browser.newPage({viewport:{width:1280,height:850}});
 page.on('pageerror',error=>errors.push(String(error)));
 await page.addInitScript(saved=>localStorage.setItem('mova-v03',JSON.stringify(saved)),{plan});
 await page.route(url=>url.pathname==='/api/city-photo',r=>r.fulfill({status:200,contentType:'application/json',body:'{"photo":null}'}));
 await page.route(url=>url.pathname==='/api/rentals',r=>{
  if(r.request().url().includes('status=1'))return r.fulfill({status:200,contentType:'application/json',body:'{"source":"RealtyAPI","provider":"Apartments.com","configured":true}'});
  const url=new URL(r.request().url());
  assert.equal(url.searchParams.get('bedroomChoice'),'1','Household recommendation is used in search');
  assert.equal(url.searchParams.get('provider'),null,'No Zillow provider selector');
  const body={status:'live',provider:'Apartments.com',source:'RealtyAPI',listings,buildings,
   unmapped:[],diagnostics:{providerCount:3,matched:3,unmapped:0,excludedForSale:0,excludedTooFewBeds:0,excludedNoAddress:0,duplicates:0},
   notice:'Controlled Apartments.com browser fixtures'};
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
 assert.match(await page.locator('.mova-recommended-space').innerText(),/1 bed/);
 assert.equal(await page.locator('.mova-bedroom-option').count(),0,'No manual bedroom size question');
 assert.equal(await page.locator('.mova-rental-source-switch').count(),0,'No provider selector');
 assert.equal(await page.locator('.rental-price-row').count(),0,'No rent style toggle');
 assert.equal(await page.getByText('Search another way').count(),0);
 assert.equal(await page.getByText('Use driving time in recommendations').count(),0);
 const search=async()=>{
  await page.getByRole('button',{name:/Explore my matches|Refresh my matches/}).click();
  await page.locator('.mova-match-button').getByText('Finding your places…').waitFor({state:'hidden',timeout:90000}).catch(()=>{});
  await page.locator('.mova-community-card').first().waitFor({state:'visible',timeout:30000});
 };
 await page.locator('.rental-priority-reset').click();
 await page.locator('.rental-priority-chips button').filter({hasText:'Groceries'}).click();
 await search();
 const names=()=>page.locator('.mova-community-card h4').allTextContents();
 assert.deepEqual(await names(),['The Marketside Apartments','The Parkside Apartments']);
 assert.equal(await page.locator('.mova-community-card .mova-rental-gallery').count(),2);
 assert.match(await page.locator('.mova-community-card').first().innerText(),/\$1,450 - \$2,350/);
 assert.equal(await page.locator('.mova-community-primary').count(),2,'Property pages have Apartments.com CTA');
 assert.match(await page.locator('.mova-community-primary').first().getAttribute('href'),/^https:\/\/www\.apartments\.com/);
 await page.locator('.mova-community-map-btn').first().click();
 assert.ok(await page.locator('.mova-community-card').first().evaluate(x=>x.classList.contains('is-selected')));
 await page.locator('.rental-priority-reset').click();
 await page.locator('.rental-priority-chips button').filter({hasText:'Parks'}).click();
 await search();
 assert.deepEqual(await names(),['The Parkside Apartments','The Marketside Apartments'],'Nearby preferences must change area ranking');
 await page.setViewportSize({width:390,height:844});
 assert.equal(await page.locator('.mova-community-card').count(),2);
 const overflow=await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth);
 assert.ok(overflow<=12,'Mobile horizontal overflow: '+overflow+'px');
 assert.deepEqual(errors,[],'No uncaught browser JavaScript exceptions allowed');
 console.log('PASS: live UI under Apartments.com fixtures, household-recommended bed count, spatial ranking, rent range cards, map selection, mobile width');
}finally{await browser.close()}
