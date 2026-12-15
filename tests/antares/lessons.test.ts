import test from 'node:test';
import assert from 'node:assert/strict';
import {ANTARES_COMPONENTS,lessonValue,lessonCurve} from '../../src/studies/antares/antares-lessons.js';
const close=(a:number,b:number)=>assert.ok(Math.abs(a-b)<1e-10);
test('teaching models recover analytic limits and independent unit conversions',()=>{
 close(lessonValue('shield',0),1);close(lessonValue('shield',2),Math.exp(-2));
 close(lessonValue('drums',1),1);assert.ok(lessonValue('drums',.95)<1);assert.ok(lessonValue('drums',1.05)>1);
 close(lessonValue('core',50),.2);close(lessonValue('core',100),.1);
 close(lessonValue('pipes',0),0);close(lessonValue('pipes',1000),250);
 close(lessonValue('exchanger',.005),5);close(lessonValue('cycle',600),50);
 close(lessonValue('power',100),1000);close(lessonValue('power',90),900);
});
test('worked comparisons preserve inverse conductivity and direct heat and resistance scaling',()=>{
 close(lessonValue('core',25)/lessonValue('core',100),4);
 close(lessonValue('pipes',1000)/lessonValue('pipes',250),4);
 close(lessonValue('exchanger',.010)/lessonValue('exchanger',.002),5);
});
test('all controls have finite curves within their declared domain',()=>{
 for(const item of ANTARES_COMPONENTS){
  const curve=lessonCurve(item.id);assert.equal(curve.length,61);
  close(curve[0].x,item.min);close(curve.at(-1)!.x,item.max);
  assert.ok(curve.every(p=>Number.isFinite(p.y)));
  for(const value of [NaN,Infinity,item.min-1,item.max+1])assert.throws(()=>lessonValue(item.id,value),RangeError);
 }
});
