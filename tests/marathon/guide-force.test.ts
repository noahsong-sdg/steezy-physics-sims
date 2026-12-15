import test from 'node:test';
import assert from 'node:assert/strict';
import {turningReference,turningDensity} from '../../src/studies/marathon/course/guide-force.js';
const near=(a:number,b:number,tolerance=1e-8)=>assert.ok(Math.abs(a-b)<tolerance,`${a} != ${b}`);

test('inward acceleration bends motion without changing speed; free motion stays tangent',()=>{
 for(const angle of [0,.1,.5,1]){
  const s=turningReference(angle),h=1e-5,a=turningReference(angle-h),b=turningReference(angle+h);
  near(Math.hypot(s.x,s.y),1);near(Math.hypot(s.vx,s.vy),1);near(s.vx*s.ax+s.vy*s.ay,0);
  near((b.x-a.x)/(2*h),s.vx);near((b.y-a.y)/(2*h),s.vy);
  near((b.vx-a.vx)/(2*h),s.ax);near((b.vy-a.vy)/(2*h),s.ay);
  near(s.ax,-s.x);near(s.ay,-s.y);near(s.freeX,1);near(s.freeY,-angle);
  if(angle>0)assert.ok(Math.hypot(s.freeX,s.freeY)>1,'free motion leaves the circle tangentially');
 }
});
test('the density reference obeys ideal isothermal radial force balance for each isotope',()=>{
 const masses=[6.0151228874,7.0160034366];
 for(const mass of masses){
  assert.equal(turningDensity(0,mass),1);
  for(const r of [.1,.5,.9]){
   const h=1e-5,logSlope=(Math.log(turningDensity(r+h,mass))-Math.log(turningDensity(r-h,mass)))/(2*h);
   near(logSlope*1.380649e-23*500/(mass*1.66053906892e-27*1500**2),r);
  }
 }
 assert.ok(turningDensity(1,masses[1])>turningDensity(1,masses[0]));
 near(turningDensity(1,masses[0]),5.09,.01);near(turningDensity(1,masses[1]),6.68,.01);
});
