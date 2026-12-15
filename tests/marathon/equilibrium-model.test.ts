import test from 'node:test';
import assert from 'node:assert/strict';
import {solveEquilibrium,type EquilibriumConfig} from '../../src/studies/marathon/reference/equilibrium-model.js';
import {centrifuge} from '../../src/studies/marathon/reference/centrifuge.js';
import {equilibriumPresentation} from '../../src/studies/marathon/reference/focused-diagnostics.js';
import {centrifugeDiagnostics} from '../../src/studies/marathon/reference/centrifuge-diagnostics.js';
const c:EquilibriumConfig={radius:.48,rotationRadS:10000,ionTemperatureEV:5,electronTemperatureEV:5,bins:100,
 species:[{massU:40,chargeState:1,axisFraction:.5},{massU:84,chargeState:1,axisFraction:.5}],
 magneticT:.1,densityWidthM:.25,axisDensityM3:1e17};

test('legacy equilibrium requests retain their exact central-boundary profiles',()=>{
 const legacy={...c};delete legacy.closure;delete legacy.compositionBoundary;
 assert.deepEqual(solveEquilibrium(legacy).profiles,centrifuge(c).profiles);
});

test('both equilibrium closures rerun bulk inversion at each selected radial resolution',()=>{
 for(const closure of ['corotating','gaussian'] as const){
  const config={...c,closure,compositionBoundary:'bulk' as const,bulkFractionA:.35};
  const coarse=solveEquilibrium(config),fine=solveEquilibrium({...config,bins:400});
  for(const result of [coarse,fine]){
   assert.ok(Math.abs(centrifugeDiagnostics(result).bulkNumberFractions[0]!-.35)<1e-9);
   assert.equal(result.composition.boundary,'bulk');
  }
  assert.notEqual(coarse.species[0].axisFraction,fine.species[0].axisFraction);
 }
});

test('closure and composition boundaries reject unknown values and unsupported Gaussian charge mixtures',()=>{
 assert.throws(()=>solveEquilibrium({...c,closure:'unknown' as 'gaussian'}));
 assert.throws(()=>solveEquilibrium({...c,compositionBoundary:'feed' as 'bulk'}));
 assert.throws(()=>solveEquilibrium({...c,compositionBoundary:'bulk',bulkFractionA:NaN}));
 assert.throws(()=>solveEquilibrium({...c,closure:'gaussian',species:[c.species[0],{...c.species[1],chargeState:2}]}),/equal ion charge/);
});

test('Gaussian width, density and magnetic field retain their distinct physical effects',()=>{
 const config={...c,closure:'gaussian' as const},baseline=solveEquilibrium(config);
 assert.ok('gaussianProfiles' in baseline);
 const width=solveEquilibrium({...config,densityWidthM:.4});assert.ok('gaussianProfiles' in width);
 assert.notEqual(width.gaussianProfiles.at(-1)!.totalIonDensityM3,baseline.gaussianProfiles.at(-1)!.totalIonDensityM3);
 const dense=solveEquilibrium({...config,axisDensityM3:1e18});assert.ok('gaussianProfiles' in dense);
 assert.deepEqual(dense.profiles,baseline.profiles);
 const outer=dense.gaussianProfiles.at(-1)!,reference=baseline.gaussianProfiles.at(-1)!;
 assert.ok(Math.abs(outer.currentDensityAM2/reference.currentDensityAM2-10)<1e-12);
 assert.ok(Math.abs(outer.totalIonDensityM3/reference.totalIonDensityM3-10)<1e-12);
 const field=solveEquilibrium({...config,magneticT:.2});assert.ok('gaussianProfiles' in field);
 assert.notEqual(field.gaussianProfiles.at(-1)!.laboratoryPotentialV,reference.laboratoryPotentialV);
 assert.notEqual(field.gaussianProfiles.at(-1)!.electronVelocityMS,reference.electronVelocityMS);
 for(const change of [{rotationRadS:20000},{ionTemperatureEV:10},{electronTemperatureEV:10},
  {species:[c.species[0],{...c.species[1],massU:120}]}]){
  assert.notDeepEqual(equilibriumPresentation(solveEquilibrium({...config,...change}),.7).curves,equilibriumPresentation(baseline,.7).curves);
 }
 const before=centrifugeDiagnostics(baseline,.7),after=centrifugeDiagnostics(baseline,.5);
 assert.notEqual(before.outer.speciesInventoryFractions[1],after.outer.speciesInventoryFractions[1]);
});
