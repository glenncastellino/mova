import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const ts=require('typescript'),source=readFileSync('src/lib/tax2026.ts','utf8');
const js=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
const exports={exports:{}};new Function('module','exports','require',js)(exports,exports.exports,require);
const {estimateTakehome2026,bracketTax}=exports.exports;
test('2026 federal single filer brackets and annual net are progressive',()=>{
 const low=estimateTakehome2026({gross:0,state:'TX',filing:'single'});assert.equal(low.monthlyNet,0);
 const one=estimateTakehome2026({gross:100000,state:'TX',filing:'single'});
 assert.equal(one.federal,13170);assert.ok(one.monthlyNet>0);
 const upper=estimateTakehome2026({gross:500000,state:'TX',filing:'single'});assert.ok(upper.federal>one.federal);
 assert.equal(bracketTax(12400,[[12400,.1],[Infinity,.12]]),1240);
});
test('no-income-tax state is zero; unsupported states are not silently zero',()=>{
 const tx=estimateTakehome2026({gross:95000,state:'TX',filing:'single'});
 assert.equal(tx.stateTax,0);assert.equal(tx.knownState,true);
 const ca=estimateTakehome2026({gross:95000,state:'CA',filing:'single'});
 assert.equal(ca.stateTax,null);assert.equal(ca.monthlyNet,null);
});
test('Arizona state model is positive and manual override changes monthly estimate',()=>{
 const az=estimateTakehome2026({gross:95000,state:'AZ',filing:'single'});
 assert.ok(az.stateTax>0);const adjusted=estimateTakehome2026({gross:95000,state:'AZ',filing:'single',stateAnnualOverride:1000});
 assert.ok(adjusted.monthlyNet>az.monthlyNet);
});
test('FICA exemption and recurring payroll deductions',()=>{
 const base=estimateTakehome2026({gross:75000,state:'FL',filing:'single'});
 const exempt=estimateTakehome2026({gross:75000,state:'FL',filing:'single',ficaExempt:true});
 assert.equal(exempt.payroll,0);assert.ok(exempt.monthlyNet>base.monthlyNet);
 const deductions=estimateTakehome2026({gross:75000,state:'FL',filing:'single',monthlyDeductions:300});
 assert.equal(deductions.monthlyNet,base.monthlyNet-300);
});
test('alternate filing statuses affect federal estimate; negative input fails',()=>{
 const single=estimateTakehome2026({gross:120000,state:'TX',filing:'single'});
 const joint=estimateTakehome2026({gross:120000,state:'TX',filing:'joint'});
 assert.ok(joint.federal<single.federal);
 assert.throws(()=>estimateTakehome2026({gross:-1,state:'TX',filing:'single'}));
});
