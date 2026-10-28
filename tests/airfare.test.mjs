import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url),ts=require('typescript');
const js=ts.transpileModule(readFileSync('src/lib/airfare.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
const out={exports:{}};new Function('module','exports','require',js)(out,out.exports,require);
const {normalize,iso,validReturn}=out.exports;
test('cheapest observed positive fare on date, not fake zero or cross-route',()=>{
 const fares=normalize([
  {origin:'BOS',destination:'PHX',departure_at:'2026-11-04T10:00:00Z',price:180,airline:'AA'},
  {origin:'BOS',destination:'PHX',departure_at:'2026-11-04T12:00:00Z',price:150,airline:'DL'},
  {origin:'BOS',destination:'PHX',departure_at:'2026-11-05T12:00:00Z',price:0},
  {origin:'BOS',destination:'LAX',departure_at:'2026-11-06T12:00:00Z',price:90},
  {origin:'BOS',destination:'PHX',departure_at:'2026-11-30T12:00:00Z',price:80}
 ],'BOS','PHX','2026-11-04',14);
 assert.equal(fares.length,1);assert.equal(fares[0].price,150);assert.equal(fares[0].currency,'USD');
});
test('two-week windows and expired prices are excluded',()=>{
 const fares=normalize([
  {departure_at:'2026-11-03T10:00:00Z',price:70},
  {departure_at:'2026-11-04T10:00:00Z',price:80,expires_at:'2020-01-01T00:00:00Z'},
  {departure_at:'2026-11-17T10:00:00Z',price:95},
  {departure_at:'2026-11-18T10:00:00Z',price:100}
 ],'BOS','PHX','2026-11-04',14);
 assert.deepEqual(fares.map(x=>x.date),['2026-11-17']);
});
test('round-trip only selects matching return day',()=>{
 const fares=normalize([{departure_at:'2026-11-04T10:00:00Z',return_at:'2026-11-11T10:00:00Z',price:220},{departure_at:'2026-11-04T10:00:00Z',return_at:'2026-11-13T10:00:00Z',price:190}],'BOS','PHX','2026-11-04',14,'2026-11-11');
 assert.equal(fares.length,1);assert.equal(fares[0].price,220);
});
test('provider links are restricted to expected search path',()=>{
 const fares=normalize([{departure_at:'2026-11-04T10:00:00Z',price:180,link:'https://evil.example'},{departure_at:'2026-11-05T10:00:00Z',price:200,link:'/search/BOS0411PHX'}],'BOS','PHX','2026-11-04',14);
 assert.equal(fares[0].providerLink,undefined);assert.ok(fares[1].providerLink.startsWith('https://www.aviasales.com/search/'));
});
test('date shape and round-trip input validated',()=>{
 assert.equal(iso('2026-11-04'),true);assert.equal(iso('2026-11'),false);
 assert.equal(validReturn('2026-11-10','2026-11-04'),true);
 assert.equal(validReturn('2026-11-03','2026-11-04'),false);
});
