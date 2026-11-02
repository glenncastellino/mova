import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

test('flight calendar searches are explicit, not automatic on mount or date selection',()=>{
 const s=readFileSync('src/components/FlightPlanner.tsx','utf8');
 assert.match(s,/onClick=\{\(\)=>void lookup\(\)\}/);
 assert.match(s,/onClick=\{\(\)=>setChosenDate\(day\)\}/);
 assert.match(s,/Show flight options/);
 assert.match(s,/Array\.from\(\{length:4\}/);
 assert.match(s,/setSearchActivated\(true\)/);
 assert.match(s,/optionsByKey\[optionsKey\]/);
 assert.match(s,/inFlightOptions/);
 assert.match(s,/sessionStorage\.getItem\(key\)/);
 assert.match(s,/flightDate!==arrival&&chosenDate!==arrival/);
 assert.doesNotMatch(s,/requestId\.current\+\+;setOffers\(\[\]\)/);
 assert.doesNotMatch(s,/setShowOptions\(false\)/);
 assert.doesNotMatch(s,/flight-selected|Find 14-day prices/);
 assert.doesNotMatch(s,/TRAVELPAYOUTS_API_KEY|manualTotal|setFlightBudget|setSelected/);
 assert.match(s,/sessionStorage\.setItem\(key/);
});
test('flight calendar passes adult and child counts, not a fake all-adult fare',()=>{
 const s=readFileSync('src/components/FlightPlanner.tsx','utf8');
 assert.match(s,/adults:'1'/);
 assert.match(s,/children:'0'/);
 assert.match(s,/per adult ticket/);
 assert.doesNotMatch(s,/adultCount|childCount|price\s*\*\s*adults/);
});
