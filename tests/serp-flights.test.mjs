import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url),ts=require('typescript');
const js=ts.transpileModule(readFileSync('src/lib/serp-flights.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
const moduleObj={exports:{}};new Function('module','exports','require',js)(moduleObj,moduleObj.exports,require);
const {normalizeGoogleFlights,safeGoogleFlightsLink}=moduleObj.exports;

test('normalizes lowest real fares from best and other flights for the requested group',()=>{
 const data={
  best_flights:[{price:250,total_duration:185,flights:[{airline:'Delta',flight_number:'DL 12',departure_airport:{time:'2026-11-30 10:00'},arrival_airport:{time:'2026-11-30 13:05'}}],extensions:['Checked baggage for a fee']}],
  other_flights:[{price:180,total_duration:240,flights:[{airline:'American',flight_number:'AA 10',departure_airport:{time:'2026-11-30 07:00'}},{airline:'American',flight_number:'AA 11',arrival_airport:{time:'2026-11-30 12:00'}}]}],
  search_metadata:{status:'Success',processed_at:'2026-11-02 20:00 UTC',google_flights_url:'https://www.google.com/travel/flights?hl=en'}
 };
 const r=normalizeGoogleFlights(data);
 assert.deepEqual(r.offers.map(f=>f.price),[180,250]);
 assert.deepEqual(r.offers.map(f=>f.stops),[1,0]);
 assert.equal(r.offers[0].airline,'American');
 assert.equal(r.offers[1].durationMinutes,185);
 assert.deepEqual(r.offers[1].baggageNotes,['Checked baggage for a fee']);
 assert.ok(r.googleFlightsUrl.startsWith('https://www.google.com/travel/flights'));
});
test('ignores missing, zero or nonsensical prices; accepts other_flights when best_flights absent',()=>{
 const r=normalizeGoogleFlights({other_flights:[{price:0,flights:[{}]},{price:-2,flights:[{}]},{price:120,flights:[]},{price:95,flights:[{}]}]});
 assert.equal(r.offers.length,1);assert.equal(r.offers[0].price,95);
 assert.equal(r.offers[0].durationMinutes,null);
});
test('does not follow arbitrary provider links',()=>{
 assert.equal(safeGoogleFlightsLink('https://evil.example/travel/flights'),null);
 assert.equal(safeGoogleFlightsLink('http://www.google.com/travel/flights'),null);
 assert.equal(safeGoogleFlightsLink('https://www.google.com.evil.com/travel/flights'),null);
 assert.equal(safeGoogleFlightsLink('https://google.com/travel/flights?hl=en')?.startsWith('https://google.com/travel/flights'),true);
});
test('backend never exposes private key or preloads 14 SerpApi searches',()=>{
 const route=readFileSync('src/app/api/flight-offers/route.ts','utf8');
 assert.match(route,/process\.env\.SERPAPI_API_KEY/);
 assert.match(route,/google_flights/);
 assert.match(route,/adults:String\(adults\),children:String\(children\)/);
 assert.doesNotMatch(route,/Promise\.all\(|for\s*\(let i=0;i<14/);
 assert.match(route,/cacheKey/);
});
