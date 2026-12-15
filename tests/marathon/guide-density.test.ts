import test from 'node:test';
import assert from 'node:assert/strict';
import {densityScan} from '../../src/studies/marathon/course/guide-density.js';
import {turningDensity} from '../../src/studies/marathon/course/guide-force.js';

const near=(a:number,b:number)=>assert.ok(Math.abs(a-b)<1e-9,`${a} != ${b}`);

test('radius and temperature slices obey the stated equilibrium and its limiting cases',()=>{
 for(const temperature of [250,500,1500])for(const radius of [0,3,6,12]){
  const data=densityScan(radius,temperature);
  for(const [i,mass]of [6.0151228874,7.0160034366].entries()){
   const omega=12500,r=radius/100;
   near(data.selected[i],Math.exp(mass*1.66053906892e-27*omega**2*r*r/(2*1.380649e-23*temperature)));
   near(data.radius[i][0],1);
   near(data.radius[i][100],turningDensity(1,mass,temperature));
   near(data.temperature[i][0],turningDensity(radius/12,mass,250));
   near(data.temperature[i][100],turningDensity(radius/12,mass,1500));
   assert.ok(data.radius[i].every((v,j,a)=>j===0||v>=a[j-1]));
   assert.ok(data.temperature[i].every((v,j,a)=>j===0||v<=a[j-1]));
  }
  assert.ok(data.selected[1]>=data.selected[0]);
 }
 near(densityScan(12,500).selected[0],turningDensity(1,6.0151228874));
 for(const mass of [6.0151228874,7.0160034366]){
  near(Math.log(turningDensity(1,mass,1000)),Math.log(turningDensity(1,mass,500))/2);
  near(Math.log(turningDensity(.5,mass)),Math.log(turningDensity(1,mass))/4);
 }
 assert.deepEqual(densityScan(0,500).temperature.map(curve=>new Set(curve)),[new Set([1]),new Set([1])]);
});
