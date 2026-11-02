import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url),ts=require('typescript');
const js=ts.transpileModule(readFileSync('src/lib/searchapi-calendar.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
const mod={exports:{}};new Function('module','exports','require',js)(mod,mod.exports,require);
const {normalizeFlightCalendar,plusDays,safeGoogleFlightUrl}=mod.exports;

test('calendar returns genuine lowest per-date prices for the requested four days',()=>{
 const result=normalizeFlightCalendar({calendar:[
  {departure:'2026-11-30',price:270},{departure:'2026-11-30',price:215},
  {departure:'2026-12-01',price:0},{departure:'2026-12-02',has_no_flights:true,price:300},
  {departure:'2026-12-03',price:225},{departure:'2026-12-04',price:150},
  {departure:'2026-12-08',price:'199'}
 ],search_metadata:{created_at:'2026-11-02T20:00:00Z'}},'2026-11-30',4);
 assert.deepEqual(result.fares.map(x=>[x.date,x.price]),[['2026-11-30',215],['2026-12-03',225]]);
 assert.equal(result.fares[0].currency,'USD');
 assert.equal(result.fares[0].source,'SearchAPI / Google Flights');
});
test('round trip keeps only fixed matching return date',()=>{
 const result=normalizeFlightCalendar({calendar:[
  {departure:'2026-11-30',return:'2026-12-19',price:300},
  {departure:'2026-11-30',return:'2026-12-20',price:220}
 ]},'2026-11-30',4,'2026-12-19');
 assert.deepEqual(result.fares.map(x=>x.price),[300]);
});
test('date window spans four calendar days',()=>{
 assert.equal(plusDays('2026-11-30',3),'2026-12-03');
 assert.equal(plusDays('2026-12-30',3),'2027-01-02');
});
test('rejects arbitrary provider links',()=>{
 assert.equal(safeGoogleFlightUrl('https://evil.example/travel/flights'),undefined);
 assert.equal(safeGoogleFlightUrl('http://google.com/travel/flights'),undefined);
 assert.ok(safeGoogleFlightUrl('https://www.google.com/travel/flights?hl=en'));
});
test('SearchAPI calendar uses one authorized backend request for full range, never key in URL',()=>{
 const s=readFileSync('src/app/api/flights/route.ts','utf8');
 assert.match(s,/process\.env\.SEARCHAPI_API_KEY/);
 assert.match(s,/outbound_date_start:date,outbound_date_end:end/);
 assert.match(s,/Authorization:'Bearer '\+key/);
 assert.doesNotMatch(s,/api_key:key|TRAVELPAYOUTS_API_KEY|Promise\.all/);
 assert.match(s,/adults:'1',children:'0'/);
 assert.match(s,/priceBasis:'one_adult'/);
 assert.match(s,/const end=plusDays\(date,3\)/);
 assert.match(s,/normalizeFlightCalendar\(raw,date,4,/);
 assert.doesNotMatch(s,/adults:String\(adults\)/);
});
