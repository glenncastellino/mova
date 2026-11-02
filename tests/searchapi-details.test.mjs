import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url),ts=require('typescript');
const src=readFileSync('src/lib/searchapi-details.ts','utf8');
const js=ts.transpileModule(src,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
const out={exports:{}};new Function('module','exports','require',js)(out,out.exports,require);
const {normalizeFlightOptions,safeAirlineLogo}=out.exports;

test('normalize real flight options, cheapest first, with airline logos and stops',()=>{
 const result=normalizeFlightOptions({
  best_flights:[{price:258,airline_logo:'https://www.gstatic.com/flights/airline_logos/70px/DL.png',total_duration:180,flights:[{airline:'Delta',flight_number:'DL 500',departure_airport:{time:'08:45'},arrival_airport:{time:'11:45'}}]}],
  other_flights:[{price:179,total_duration:310,flights:[{airline:'American',flight_number:'AA 10',departure_airport:{time:'06:00'}},{airline:'American',flight_number:'AA 11',arrival_airport:{time:'10:10'}}],layovers:[{name:'ORD'}],extensions:['Checked bag costs extra']}]
 });
 assert.deepEqual(result.map(x=>x.price),[179,258]);
 assert.deepEqual(result.map(x=>x.stops),[1,0]);
 assert.equal(result[1].logo,'https://www.gstatic.com/flights/airline_logos/70px/DL.png');
 assert.equal(result[0].layovers[0],'ORD');
 assert.equal(result[0].baggage[0],'Checked bag costs extra');
 assert.equal(result[0].departure,'06:00');
});
test('logos only accepted from trusted Google Flights airline-logo path',()=>{
 assert.equal(safeAirlineLogo('https://www.gstatic.com/flights/airline_logos/70px/AA.png')!==null,true);
 assert.equal(safeAirlineLogo('https://evil.example/flights/airline_logos/70px/AA.png'),null);
 assert.equal(safeAirlineLogo('https://www.gstatic.com.attacker.com/flights/airline_logos/70px/AA.png'),null);
 assert.equal(safeAirlineLogo('http://www.gstatic.com/flights/airline_logos/70px/AA.png'),null);
});
test('invalid or empty fares never become flight option cards',()=>{
 const results=normalizeFlightOptions({best_flights:[{price:0,flights:[{}]},{price:150,flights:[]},{price:'200',flights:[{}]},{price:270,flights:[{airline:'United'}]}]});
 assert.equal(results.length,1);assert.equal(results[0].price,270);
});
test('details use one adult and do not fire a second UI button',()=>{
 const route=readFileSync('src/app/api/flight-options/route.ts','utf8');
 const ui=readFileSync('src/components/FlightOptions.tsx','utf8');
 const parent=readFileSync('src/components/FlightPlanner.tsx','utf8');
 assert.match(route,/engine:'google_flights'/);
 assert.match(route,/adults:'1',children:'0'/);
 assert.match(route,/process\.env\.SEARCHAPI_API_KEY/);
 assert.doesNotMatch(ui,/onClick=\{\(\)=>void search\(\)\}/);
 assert.match(parent,/fetch\('\/api\/flight-options\?'/);
 assert.match(ui,/Per adult ticket/);
 assert.match(parent,/const selectedOptions=optionsByKey\[optionsKey\]/);
 assert.match(parent,/setOptionsByKey\(prev=>\(\{\.\.\.prev,\[key\]:state\}\)\)/);
 assert.match(parent,/searchActivated&&<FlightOptions/);
 assert.match(route,/retryable:true/);
 assert.doesNotMatch(ui,/Promise\.all|\*\s*adults/);
});
