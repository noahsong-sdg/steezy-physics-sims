import test from 'node:test';
import assert from 'node:assert/strict';
import {solveEquilibrium} from '../../src/studies/marathon/reference/equilibrium-model.js';
import {equilibriumPresentation} from '../../src/studies/marathon/reference/focused-diagnostics.js';

test('all coupled field/composition boundary combinations retain the declared B boundary and generalized potential in plotted data',()=>{
 const c={radius:.48,rotationRadS:10000,ionTemperatureEV:5,electronTemperatureEV:5,bins:100,
  species:[{massU:40,chargeState:1,axisFraction:.5},{massU:84,chargeState:1,axisFraction:.5}],
  closure:'magnetic-gaussian' as const,magneticT:.1,densityWidthM:.25,axisDensityM3:1e17,bulkFractionA:.35};
 for(const magneticBoundary of ['axis','wall'] as const)for(const compositionBoundary of ['central','bulk'] as const){
  const r=solveEquilibrium({...c,magneticBoundary,compositionBoundary});assert.equal(r.model,'coupled-magnetic-gaussian');
  if(r.model!=='coupled-magnetic-gaussian')throw new Error('Wrong closure');
  assert.ok(Math.abs((magneticBoundary==='axis'?r.axisMagneticT:r.wallMagneticT)-c.magneticT)<1e-14);
  const p=equilibriumPresentation(r,.7),field=p.curves.find(curve=>curve.yLabel==='Axial magnetic field (T)');
  assert.deepEqual(field?.y,r.gaussianProfiles.map(point=>point.magneticFieldT));
  const potential=p.curves.find(curve=>curve.label==='ψ = φ − Ω ∫ B(r)r dr');
  r.gaussianProfiles.forEach((point,i)=>assert.ok(Math.abs(point.laboratoryPotentialV-c.rotationRadS*point.magneticFluxTM2-potential!.y[i])<1e-12));
  if(compositionBoundary==='bulk')assert.ok(Math.abs(p.diagnostics.bulkNumberFractions[0]!-c.bulkFractionA)<1e-9);
  else assert.equal(r.species[0].axisFraction,.5);
 }
});
