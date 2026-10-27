import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const ts=require('typescript');
const code=readFileSync('src/lib/origin.ts','utf8');
const transpiled=ts.transpileModule(code,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
const mod={exports:{}};
new Function('module','exports','require',transpiled)(mod,mod.exports,require);
const {cityLocation}=mod.exports;

test('reverse location becomes a human-editable approximate city, not a street address or precise GPS',()=>{
 const result=cityLocation({lat:42.349083,lon:-71.103583,city:'Boston',region:'Massachusetts',regionCode:'MA',country:'us'});
 assert.deepEqual(result,{lat:42.35,lon:-71.1,label:'Boston, Massachusetts',city:'Boston',region:'Massachusetts',regionCode:'MA',country:'us'});
 assert.doesNotMatch(result.label,/street|unit|avenue/i);
});
test('unresolved, bad and nonnumeric locations cannot be treated as valid departure cities',()=>{
 assert.equal(cityLocation({lat:42,lon:-71,city:''}),null);
 assert.equal(cityLocation({lat:100,lon:20,city:'Boston'}),null);
 assert.equal(cityLocation({lat:'not-a-number',lon:20,city:'Boston'}),null);
 assert.equal(cityLocation({lat:42,lon:null,city:'Boston'}),null);
});
test('city label does not duplicate its region when same',()=>{
 const result=cityLocation({lat:'33.4484',lon:'-112.074',city:'Phoenix',region:'Phoenix'});
 assert.equal(result.label,'Phoenix');
 assert.equal(result.lon,-112.07);
});
