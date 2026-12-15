import test from 'node:test';
import assert from 'node:assert/strict';
import {ANTARES_COMPONENTS,lessonValue} from '../../src/studies/antares/antares-lessons.js';
import {plantAccount,PLANT_ACCOUNT_CASES,decisionCase} from '../../scientific/reference-models/antares/antares-engineering-practice.js';

test('the common energy account closes and counts compressor work only within the cycle',()=>{
 const a=plantAccount({heat:100,turbine:40,compressor:15,generatorEfficiency:.9,plantUse:5});
 assert.deepEqual(a,{shaft:25,gross:22.5,cooler:75,generatorLoss:2.5,net:17.5,rejected:82.5,residual:0});
 for(const heat of [50,100,200])for(const efficiency of [0,.5,1]){
  const p={heat,turbine:.6*heat,compressor:.2*heat,generatorEfficiency:efficiency,plantUse:0},r=plantAccount(p);
  assert.ok(Math.abs(heat-r.net-r.rejected)<1e-10);
  assert.equal(r.gross+r.generatorLoss,r.shaft);
  assert.equal(r.shaft+r.cooler,heat);
 }
 const base=PLANT_ACCOUNT_CASES[0],moreUse=plantAccount({...base,plantUse:base.plantUse+2});
 assert.equal(moreUse.net,a.net-2);assert.equal(moreUse.rejected,a.rejected+2);
});

test('the account rejects impossible input states instead of displaying invented balances',()=>{
 const p=PLANT_ACCOUNT_CASES[0];
 for(const invalid of [{heat:0},{heat:NaN},{compressor:-1},{turbine:10},{turbine:200},{generatorEfficiency:1.1},{plantUse:30}])assert.throws(()=>plantAccount({...p,...invalid}),RangeError);
});

test('every component choice reverses when the controlling requirements change',()=>{
 for(const {id} of ANTARES_COMPONENTS){
  const initial=decisionCase(id,0),changed=decisionCase(id,1);
  assert.deepEqual(initial.candidates.map(c=>c.feasible),[true,false],id);
  assert.deepEqual(changed.candidates.map(c=>c.feasible),[false,true],id);
  for(const c of initial.candidates){
   assert.ok(Number.isFinite(lessonValue(id,c.input)));
   if(id!=='pipes')assert.equal(c.output,lessonValue(id,c.input));
  }
 }
 assert.throws(()=>decisionCase('core',2),RangeError);
 assert.throws(()=>decisionCase('core',NaN),RangeError);
});
