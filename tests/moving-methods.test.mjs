import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const ui=readFileSync('src/components/MovingPlanner.tsx','utf8');
const css=readFileSync('src/app/globals.css','utf8');
const planner=readFileSync('src/components/Planner.tsx','utf8');

test('moving route has anchored endpoints and truck always moves forward, never reverses',()=>{
 assert.match(ui,/moving-route-endpoints/);
 assert.match(ui,/moving-route-track/);
 assert.match(ui,/moving-route-truck/);
 assert.match(ui,/\{departure\}/);
 assert.match(ui,/\{arrival\}/);
 const keyframes=css.match(/@keyframes mova-truck-one-way\{([\s\S]*?)\n\}/)?.[1]||'';
 assert.ok(keyframes,'one-way animation must exist');
 assert.match(keyframes,/72%,87%\{left:calc\(100% - 48px\)/);
 assert.match(keyframes,/92%\{left:calc\(100% - 48px\);opacity:0\}/);
 assert.match(keyframes,/93%,100%\{left:9px;opacity:0\}/);
 assert.doesNotMatch(css,/mova-truck-one-way[^;\n]*alternate/);
 assert.match(css,/@media\(prefers-reduced-motion:reduce\)\{\.moving-route-truck\{animation:none/);
});
test('two top-level methods switch details and preserve professional packing selection',()=>{
 assert.match(ui,/>Professional transport</);
 assert.match(ui,/>DIY truck rental</);
 assert.match(ui,/onService\(isProfessional\?service:'self_pack'\)/);
 assert.match(ui,/onService\('transport_only'\)/);
 assert.match(ui,/service!=='transport_only'/);
 assert.match(ui,/Self-pack, company transports/);
 assert.match(ui,/Full-service packing/);
 assert.match(ui,/onService\('packing_and_transport'\)/);
 assert.match(ui,/U-Pack/);
 assert.match(ui,/U-Box/);
 assert.match(ui,/PODS/);
 assert.match(ui,/U-Haul/);
 assert.match(ui,/Penske/);
 assert.match(ui,/Budget Truck/);
});
test('moving cost remains a real user-entered estimate, not invented provider prices',()=>{
 assert.match(ui,/Live mover quotes are not connected yet/);
 assert.match(ui,/Provider examples, not live results/);
 assert.match(ui,/onMovingQuote\(v===''/);
 assert.match(planner,/movingAllowance:movingQuote\?\?undefined/);
});
test('shipment choice and pickup date persist through existing plan storage',()=>{
 assert.match(ui,/Choose the closest shipment size/);
 assert.match(ui,/onLoad\(o.key\)/);
 assert.match(ui,/onPickupDate\(e.target.value\)/);
 assert.match(planner,/movingLoad,movingPickupDate,rentalPreferences,rentTier/);
 assert.match(planner,/setMovingLoad\(s.movingLoad\)/);
 assert.match(planner,/setMovingPickupDate\(s.movingPickupDate\)/);
 assert.match(planner,/load=\{movingLoad\}/);
});
test('downsizing offers sell, donate and recycling based on departure city',()=>{
 assert.match(ui,/Move less, save more/);
 assert.match(ui,/Find donation options/);
 assert.match(ui,/Find recycling options/);
 assert.match(ui,/Explore local selling/);
 assert.match(ui,/q:q\+' near '\+departure/);
 assert.match(ui,/!hasOrigin&&/);
});
