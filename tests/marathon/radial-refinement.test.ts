import test from 'node:test';
import assert from 'node:assert/strict';
import {productionSource,productionEvent} from '../helpers/production-code.js';
import {runInNewContext} from 'node:vm';
import {radialRefinementSettings} from '../../scientific/reference-models/marathon/radial-refinement.js';
import {solveEquilibrium,type EquilibriumConfig} from '../../src/studies/marathon/reference/equilibrium-model.js';
import {centrifugeDiagnostics} from '../../src/studies/marathon/reference/centrifuge-diagnostics.js';

const config:EquilibriumConfig={radius:.48,rotationRadS:10000,ionTemperatureEV:5,electronTemperatureEV:5,bins:400,
 species:[{massU:20,chargeState:1,axisFraction:.5},{massU:22,chargeState:1,axisFraction:.5}]};

test('finest supported radial state has no reference, so no identical-grid estimate can execute',()=>{
 const finest={...config,bins:2000};
 assert.equal(radialRefinementSettings(finest),null);
 assert.equal(finest.bins,2000);
});

test('supported radial refinements preserve physics and execute strictly larger grids',()=>{
 for(const [coarseBins,fineBins]of [[400,800],[1000,2000],[1500,2000]]){
  const coarse={...config,bins:coarseBins},fine=radialRefinementSettings(coarse)!;
  assert.equal(fine.bins,fineBins);assert.ok(fine.bins>coarse.bins);
  assert.deepEqual(fine,{...coarse,bins:fineBins});
  const a=solveEquilibrium(coarse),b=solveEquilibrium(fine);
  assert.equal(a.profiles.length,coarseBins+1);assert.equal(b.profiles.length,fineBins+1);
  assert.notEqual(a.profiles.at(-1)!.ionDensities[0],a.profiles[0].ionDensities[0],'Nonuniform witness');
 }
});
