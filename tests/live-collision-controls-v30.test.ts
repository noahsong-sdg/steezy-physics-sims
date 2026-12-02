import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {JSDOM} from 'jsdom';
import {DEFAULT_DOUBLEWELL,simulateDoublewell,validateDoublewell} from '../src/apps/marathon/reference/doublewell-dynamics.js';
import {executeSeed,validateConvergencePlan,type ConvergencePlan} from '../src/apps/marathon/reference/convergence.js';

test('omitted method retains legacy TA and collision-off dynamics are independent of sampler/locality settings',()=>{
 const base={...DEFAULT_DOUBLEWELL,particlesPerSpecies:32,duration:2e-6};
 const legacy=simulateDoublewell(base),explicit=simulateDoublewell({...base,collisionScattering:'takizuka-abe'});
 assert.equal(legacy.scatteringMethod,'takizuka-abe','omitted API settings remain the old method');
 for(const key of ['history','species','conservation','collisions'] as const)assert.deepEqual(explicit[key],legacy[key]);
 const off=simulateDoublewell({...base,collisions:false});
 const alternate=simulateDoublewell({...base,collisions:false,collisionScattering:'nanbu',collisionMethod:'axisymmetric',collisionAxialCells:9});
 for(const key of ['history','species','conservation','collisions'] as const)assert.deepEqual(alternate[key],off[key]);
 for(const collisionAxialCells of [0,-1,1.5,1025,NaN])assert.throws(()=>validateDoublewell({...base,collisionAxialCells}),/axial ring cells/);
 assert.throws(()=>validateDoublewell({...base,collisionScattering:'unknown' as never}),/TA or Nanbu/);
});

test('executed convergence geometry records independent axial count and rejects undeclared/coarsened changes',()=>{
 const base={...DEFAULT_DOUBLEWELL,particlesPerSpecies:16,duration:1e-7,collisionMethod:'axisymmetric' as const,collisionAxialCells:9};
 const run=executeSeed({id:'ring',config:base},101);
 assert.equal(run.status,'complete');assert.equal(run.numericalGeometry?.baseAxialCells,9);
 assert.equal(run.numericalGeometry?.baseAxialLengthM,base.length/9);
 assert.equal(run.raw?.spatialCollision.nominalAxialCells,9);
 const plan:ConvergencePlan={id:'independent-axes',description:'Declared settings only',seeds:[101,202],
  levels:[{id:'a',config:base},{id:'b',config:{...base,cellsAcross:6}}],comparisons:[{kind:'spatial',coarse:'a',fine:'b'}],
  tolerances:{fraction:.01,radiusFraction:.01,temperatureEV:.1,timeFraction:.02,normalizedAngularMomentum:.001,maxRawMomentumResidual:.001,maxUnresolvedExposure:.01,minimumSeeds:6}};
 validateConvergencePlan(plan);
 plan.levels[1].config={...base,collisionAxialCells:18};validateConvergencePlan(plan);
 plan.levels[1].config={...base,cellsAcross:6,collisionAxialCells:6};assert.throws(()=>validateConvergencePlan(plan),/improve/);
 plan.comparisons[0].kind='method';plan.levels[1].config={...base,collisionScattering:'nanbu'};validateConvergencePlan(plan);
 plan.levels[1].config={...base,collisionScattering:'takizuka-abe'};assert.throws(()=>validateConvergencePlan(plan),/executed collision/);
 plan.comparisons[0].kind='timestep';plan.levels[1].config={...base,dt:base.dt/2,collisionScattering:'nanbu'};
 assert.throws(()=>validateConvergencePlan(plan),/undeclared/);
});
