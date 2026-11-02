import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url),ts=require('typescript');
function load(path){const js=ts.transpileModule(readFileSync(path,'utf8'),{
 compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 const mod={exports:{}};new Function('module','exports','require',js)(mod,mod.exports,require);return mod.exports;}
const booking=load('src/lib/searchapi-booking.ts');
const settings=load('src/lib/flight-settings.ts');
const details=load('src/lib/searchapi-details.ts');

test('supports four actual SearchAPI cabin classes and validates unsupported values',()=>{
 assert.deepEqual(settings.FLIGHT_CLASSES,['economy','premium_economy','business','first_class']);
 assert.equal(settings.validFlightClass('business'),true);
 assert.equal(settings.validFlightClass('business"'),false);
});
test('local sorting handles price, departure time, arrival time, duration and stops',()=>{
 const base={airline:'Example',logo:null,flightNumbers:[],layovers:[],baggage:[],bookingToken:'token'};
 const sample=[
  {...base,id:'expensive',price:400,departure:'2026-12-08 15:00',arrival:'2026-12-09 08:00',durationMinutes:350,stops:1},
  {...base,id:'early',price:300,departure:'2026-12-08 06:00',arrival:'2026-12-08 09:00',durationMinutes:180,stops:0},
  {...base,id:'cheap',price:200,departure:'2026-12-08 12:00',arrival:'2026-12-08 20:00',durationMinutes:500,stops:2}
 ];
 const names=mode=>details.sortFlightOptions(sample,mode).map(f=>f.id);
 assert.deepEqual(names('price'),['cheap','early','expensive']);
 assert.deepEqual(names('departure_time'),['early','cheap','expensive']);
 assert.deepEqual(names('arrival_time'),['early','cheap','expensive']);
 assert.deepEqual(names('duration'),['early','expensive','cheap']);
 assert.deepEqual(names('stops'),['early','expensive','cheap']);
 assert.equal(sample[0].id,'expensive'); // no mutation of cached source list
});
test('raw flight tokens preserved for exact one-way and round-trip booking selections',()=>{
 const flights=details.normalizeFlightOptions({best_flights:[
  {price:145,booking_token:'ticketoneway123456',flights:[{airline:'Delta',flight_number:'DL 4'}]},
  {price:200,departure_token:'roundtripdepart1234',flights:[{airline:'United',flight_number:'UA 5'}]}
 ]});
 assert.equal(flights[0].bookingToken,'ticketoneway123456');
 assert.equal(flights[1].departureToken,'roundtripdepart1234');
});
test('handoff only permits Google Flights supplied POST URL, not arbitrary redirects',()=>{
 assert.equal(booking.safeGooglePost({url:'https://evil.com/travel/clk/f',post_data:'u=abc'}),null);
 assert.equal(booking.safeGooglePost({url:'http://www.google.com/travel/clk/f',post_data:'u=abc'}),null);
 assert.equal(booking.safeGooglePost({url:'https://www.google.com/travel/flights/booking',post_data:'u=abc'}),null);
 const v=booking.safeGooglePost({url:'https://www.google.com/travel/clk/f',post_data:'u=abc123&hl=en'});
 assert.equal(v.action,'https://www.google.com/travel/clk/f');
 assert.deepEqual(v.fields,[{name:'u',value:'abc123'},{name:'hl',value:'en'}]);
});
test('booking options retain seller and true price, never invent a link',()=>{
 const r=booking.normalizeBookingOptions({booking_options:[
  {book_with:'Alaska',price:190,booking_request:{url:'https://www.google.com/travel/clk/f',post_data:'u=SIGNED'}},
  {book_with:'American',price:230}
 ]});
 assert.equal(r.length,2);
 assert.equal(r[0].action,'https://www.google.com/travel/clk/f');
 assert.equal(r[1].action,null);
 assert.equal(r[1].price,230);
});
test('SearchAPI class travels to both routes and is included in client cache key',()=>{
 for(const path of ['src/app/api/flights/route.ts','src/app/api/flight-options/route.ts']){
  const s=readFileSync(path,'utf8');
  assert.match(s,/validFlightClass\(travelClass\)/);
  assert.match(s,/travel_class:travelClass/);
  assert.match(s,/returnDate,travelClass|returnDate,.*travelClass/);
 }
 const planner=readFileSync('src/components/FlightPlanner.tsx','utf8');
 assert.match(planner,/Cabin class/);
 assert.match(planner,/class:travelClass/);
 assert.match(planner,/returnDate,travelClass/);
 const ui=readFileSync('src/components/FlightOptions.tsx','utf8');
 assert.match(ui,/Sort flight options/);
 assert.match(ui,/sortFlightOptions\(offers,sortBy\)/);
 assert.match(ui,/pickFlight\(o\)/);
 assert.match(ui,/method="POST"/);
});
