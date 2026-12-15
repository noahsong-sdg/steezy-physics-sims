import test from 'node:test';
import assert from 'node:assert/strict';

import {spinReference,spinAngles} from '../../src/studies/marathon/course/readers/guide-concepts.js';

const near=(a:number,b:number,tolerance=2e-9)=>assert.ok(Math.abs(a-b)<tolerance,`${a} != ${b}`);
test('turning markers integrate the same speeds as the spin-up curves',()=>{
 for(const k of [1,2])for(const cut of [2,Infinity])for(const time of [.01,.5,1.9,2.1,3.9]){
  const h=1e-5,a=spinAngles(time-h,k,cut),b=spinAngles(time+h,k,cut),speed=spinReference(time,k,cut);
  for(const kind of ['ion','neutral'] as const)near((b[kind]-a[kind])/(2*h),speed[kind]);
 }
});
test('the animated spin reference solves the driven two-population equations and conserves collision momentum',()=>{
 for(const coupling of [1,2])for(const cut of [2,Infinity]){
  assert.deepEqual(spinReference(0,coupling,cut),{ion:0,neutral:0,total:0});
  for(const time of [.01,.5,1.9,2.1,3.9]){
   const a=spinReference(time,coupling,cut),h=1e-5;
   const before=spinReference(time-h,coupling,cut),after=spinReference(time+h,coupling,cut);
   near(a.ion+a.neutral,Math.min(time,cut));
   near((after.ion-before.ion)/(2*h),(time<cut?1:0)-coupling*(a.ion-a.neutral));
   near((after.neutral-before.neutral)/(2*h),coupling*(a.ion-a.neutral));
   assert.ok(a.ion>=a.neutral&&a.neutral>=0);
  }
  const left=spinReference(2-1e-8,coupling,cut),right=spinReference(2+1e-8,coupling,cut);
  near(left.ion,right.ion,3e-8);near(left.neutral,right.neutral,3e-8);
 }
 const weak=spinReference(1,1),strong=spinReference(1,2);
 near(weak.total,strong.total);assert.ok(strong.neutral>weak.neutral&&strong.ion<weak.ion);
});
