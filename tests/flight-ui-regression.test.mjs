import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const flight=readFileSync('src/components/FlightPlanner.tsx','utf8');
const planner=readFileSync('src/components/Planner.tsx','utf8');
const fareApi=readFileSync('src/app/api/flights/route.ts','utf8');

test('flights do not ask people to type or confirm a total flight budget',()=>{
 assert.doesNotMatch(flight,/Total flight budget|Confirm budget|manualTotal|onBudget|initialBudget|flight-budget/);
 assert.match(flight,/FlightSearchLink/);
});
test('old manually entered flight totals are no longer applied to the move estimate',()=>{
 assert.doesNotMatch(planner,/flightBudget|setFlightBudget/);
 assert.match(planner,/fmt\(financial\?\.upfront\|\|0\)/);
 assert.match(planner,/Illustrative amount before flights/);
});
test('unconfigured fare API is transparent and does not fabricate a price',()=>{
 assert.match(fareApi,/process\.env\.SEARCHAPI_API_KEY/);
 assert.match(fareApi,/configured:false/);
 assert.match(fareApi,/fares:\[\]/);
 assert.match(flight,/Show flight options/);
 assert.doesNotMatch(flight,/flight-selected|14-day calendar/);
});
