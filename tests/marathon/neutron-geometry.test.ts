import test from 'node:test';
import assert from 'node:assert/strict';
import {isotropicDiskReference} from '../../src/studies/marathon/beam/neutron-geometry.js';

const reference=(distanceM:number,sampleAreaM2=1,neutronRateS=1)=>isotropicDiskReference({distanceM,sampleAreaM2,neutronRateS});
test('disk solid angle has hemisphere, zero-source and stable far-field limits',()=>{
 assert.equal(reference(0).interceptedFraction,.5);
 assert.equal(reference(0,1,6).interceptedRateS,3);
 assert.equal(reference(.1,1,0).interceptedRateS,0);
 assert.equal(reference(.1,1,0).meanPlaneCurrentM2S,0);
 const far=reference(1e9,.01,1e12),pointCurrent=1e12/(4*Math.PI*1e18);
 assert.ok(far.interceptedFraction>0,'far-field subtraction must not cancel to zero');
 assert.ok(Math.abs(far.meanPlaneCurrentM2S/pointCurrent-1)<1e-14);
});
test('finite disk agrees with independent radial quadrature and conserves its geometric fraction',()=>{
 const distance=.1,area=.02,radius=Math.sqrt(area/Math.PI),n=20000,dr=radius/n;
 let integral=0;
 for(let i=0;i<n;i++){
  const r=(i+.5)*dr;
  integral+=distance*r/(2*(distance*distance+r*r)**1.5)*dr;
 }
 const a=reference(distance,area,1234);
 assert.ok(Math.abs(a.interceptedFraction/integral-1)<1e-8);
 assert.ok(a.interceptedFraction>0&&a.interceptedFraction<.5);
 assert.equal(a.meanPlaneCurrentM2S,a.interceptedRateS/area);
 assert.ok(a.interceptedRateS<1234);
 assert.ok(reference(distance,area*2).interceptedFraction>a.interceptedFraction);
 assert.ok(reference(distance*2,area).interceptedFraction<a.interceptedFraction);
});
test('geometric domain rejects undefined areas and nonfinite inputs without inventing flux',()=>{
 for(const c of [{distanceM:-1},{distanceM:Infinity},{sampleAreaM2:0},{sampleAreaM2:-1},{neutronRateS:NaN},{neutronRateS:-1}])
  assert.throws(()=>isotropicDiskReference({distanceM:1,sampleAreaM2:1,neutronRateS:1,...c}),/requires/);
 assert.throws(()=>reference(0,1e-300,1e300),/representable/);
});
