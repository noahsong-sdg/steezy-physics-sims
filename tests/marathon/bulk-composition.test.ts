import test from 'node:test';
import assert from 'node:assert/strict';
import {solveEquilibrium} from '../../src/studies/marathon/reference/equilibrium-model.js';
import {magneticCentrifuge} from '../../src/studies/marathon/reference/magnetic-centrifuge.js';
import {centrifugeDiagnostics} from '../../src/studies/marathon/reference/centrifuge-diagnostics.js';

test('bulk composition inversion does not reject a valid magnetic mixture because an unused pure-species trial fails',()=>{
 const base={radius:.2,rotationRadS:10000,ionTemperatureEV:5,electronTemperatureEV:5,bins:100,
  species:[{massU:40,chargeState:1,axisFraction:.5},{massU:84,chargeState:1,axisFraction:.5}],
  magneticBoundary:'axis' as const,magneticT:.06,densityWidthM:.1,axisDensityM3:1e18};
 const target=solveEquilibrium({...base,closure:'gaussian',compositionBoundary:'bulk',bulkFractionA:.5});
 const mixture=magneticCentrifuge({...base,species:target.species});
 const pure=magneticCentrifuge({...base,species:base.species.map((s,i)=>({...s,axisFraction:i?1:0}))});
 const rise=(r:typeof mixture)=>r.wallMagneticT**2-r.axisMagneticT**2;
 const wallB=Math.sqrt((rise(mixture)+rise(pure))/2);
 assert.throws(()=>magneticCentrifuge({...base,magneticBoundary:'wall',magneticT:wallB,
  species:pure.species}),/No regular nonzero-B/);
 const actual=solveEquilibrium({...base,magneticT:wallB,magneticBoundary:'wall',
  closure:'magnetic-gaussian',compositionBoundary:'bulk',bulkFractionA:.5});
 assert.ok(Math.abs(centrifugeDiagnostics(actual).bulkNumberFractions[0]!-.5)<1e-9);
 assert.ok('model' in actual);
 assert.equal(actual.model,'coupled-magnetic-gaussian');
});

