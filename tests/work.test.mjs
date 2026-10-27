import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const ts=require('typescript');
const input=readFileSync('src/lib/work.ts','utf8');
const js=ts.transpileModule(input,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
const out={exports:{}};new Function('module','exports','require',js)(out,out.exports,require);
const {effectiveWorkMode,workLocation,rentalRank,canCommute}=out.exports;
const city={lat:33.45,lon:-112.07},office={lat:33.6,lon:-112.2};
test('legacy saved plans default to workplace while explicitly remote plans stay remote',()=>{
 assert.equal(effectiveWorkMode({city,office}),'workplace');
 assert.equal(effectiveWorkMode({city,office,workMode:'remote'}),'remote');
 assert.equal(effectiveWorkMode(null),'workplace');
});
test('remote plans center rental and amenities searches on destination, not stale workplace',()=>{
 assert.deepEqual(workLocation({city,office,workMode:'remote'}),city);
 assert.deepEqual(workLocation({city,office,workMode:'workplace'}),office);
 assert.deepEqual(workLocation({city,workMode:'remote'}),city);
 assert.deepEqual(workLocation({city,workMode:'workplace'}),city);
});
test('remote rental scores ignore workplace distance; workplace scores include it',()=>{
 const remote=rentalRank(1500,2000,35,'remote'),remoteNear=rentalRank(1500,2000,2,'remote');
 assert.equal(remote,remoteNear);
 assert.ok(rentalRank(1500,2000,35,'workplace')>rentalRank(1500,2000,2,'workplace'));
});
test('commute is disabled for remote even if a previous workplace is stored',()=>{
 assert.equal(canCommute({workMode:'remote',office}),false);
 assert.equal(canCommute({workMode:'workplace',office}),true);
 assert.equal(canCommute({workMode:'workplace'}),false);
 assert.equal(canCommute({office}),true);
});
