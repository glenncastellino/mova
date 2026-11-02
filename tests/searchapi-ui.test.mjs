import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

test('flight calendar searches are explicit, not automatic on mount or date selection',()=>{
 const s=readFileSync('src/components/FlightPlanner.tsx','utf8');
 assert.match(s,/onClick=\{\(\)=>void lookup\(\)\}/);
 assert.match(s,/onClick=\{\(\)=>setChosenDate\(day\)\}/);
 assert.match(s,/Find 14-day prices/);
 assert.doesNotMatch(s,/TRAVELPAYOUTS_API_KEY|manualTotal|setFlightBudget|setSelected/);
 assert.match(s,/sessionStorage\.setItem\(quoteKey/);
});
test('flight calendar passes adult and child counts, not a fake all-adult fare',()=>{
 const s=readFileSync('src/components/FlightPlanner.tsx','utf8');
 assert.match(s,/adults:String\(adultCount\)/);
 assert.match(s,/children:String\(childCount\)/);
 assert.match(s,/Search results for your selected traveler group/);
});
