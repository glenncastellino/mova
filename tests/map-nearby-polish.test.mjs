import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url),ts=require('typescript');
const file='src/lib/map-pin-art.ts';
const js=ts.transpileModule(readFileSync(file,'utf8'),{compilerOptions:{
 module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
const mod={exports:{}};new Function('module','exports','require',js)(mod,mod.exports,require);
const {markerArt}=mod.exports;

test('map markers use real SVG pin artwork with distinct saved, active, office and POI states',()=>{
 const base=markerArt({kind:'home',label:'$1,850'});
 const saved=markerArt({kind:'home',label:'$1,850',saved:true});
 const selected=markerArt({kind:'home',label:'$1,850',selected:true});
 const office=markerArt({kind:'work',label:'WORK'});
 const place=markerArt({kind:'place',label:'G',color:'#1c7058'});
 for(const pin of [base,saved,selected,office,place]){
  assert.ok(pin.url.startsWith('data:image/svg+xml;charset=UTF-8,'));
  assert.match(decodeURIComponent(pin.url),/<svg /);
  assert.ok(pin.width>=42&&pin.height>=42);
 }
 assert.notEqual(base.url,saved.url);
 assert.notEqual(base.url,selected.url);
 assert.notEqual(office.url,base.url);
 assert.notEqual(place.url,base.url);
});
test('pin artwork escapes untrusted place names rather than injecting SVG markup',()=>{
 const art=markerArt({kind:'place',label:'<script>&'});
 const svg=decodeURIComponent(art.url);
 assert.ok(svg.includes('&lt;script&gt;&amp;'));
 assert.ok(!svg.includes('<script>'));
});
test('Google Maps updates active pin icons without rebuilding the map InfoWindow',()=>{
 const map=readFileSync('src/components/GoogleMap.tsx','utf8');
 assert.match(map,/markerBadges.current/);
 assert.match(map,/marker.setIcon\(/);
 assert.match(map,/\[ready,selected\]/);
 assert.match(map,/markerArt\(/);
 assert.match(map,/const label='\$'\+Math.round\(r.price\)/);
 assert.match(map,/\{kind:'home',id:b.id,saved\}/);
 assert.match(map,/\{kind:'work'\}/);
});
test('Nearby only shows shortlisted apartment buttons and deep links into Google Maps',()=>{
 const planner=readFileSync('src/components/Planner.tsx','utf8');
 const section=planner.slice(planner.indexOf("{activeSection==='local'&&<section"),
  planner.indexOf("{activeSection==='money'&&<section"));
 assert.match(section,/shortlist.map\(apt=><button/);
 assert.match(section,/mova-nearby-apartment-chip/);
 assert.match(section,/aria-pressed=\{nearbyApartmentId===apt.id\}/);
 assert.doesNotMatch(section,/mova-nearby-choice-index|ranked apartments|ranking score/i);
 assert.match(section,/mova-nearby-brand-mark/);
 assert.match(section,/mova-nearby-maps-link/);
 assert.match(section,/safeUrl\(x.website\)/);
 assert.match(section,/Google Maps <ExternalLink/);
});
test('map layout is deliberately bounded at desktop and offers compact/expanded mobile mode',()=>{
 const css=readFileSync('src/app/globals.css','utf8');
 const v=css.slice(css.lastIndexOf('MOVA v0.14.8'));
 const planner=readFileSync('src/components/Planner.tsx','utf8');
 assert.match(v,/height:clamp\(440px,59vh,620px\)/);
 assert.match(v,/height:325px/);
 assert.match(v,/height:min\(68svh,650px\)/);
 assert.match(planner,/className="mova-map-expand"/);
 assert.match(planner,/setMapExpanded\(v=>!v\)/);
});
