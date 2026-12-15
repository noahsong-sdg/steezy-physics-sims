import test from 'node:test';
import assert from 'node:assert/strict';
import {DEFAULT_FUSION_BEAM,simulateFusionBeam} from '../../src/studies/marathon/beam/fusion-reactor.js';
import {createFusionPlaygroundData,fusionPlaygroundData} from '../../src/studies/marathon/beam/fusion-playground.js';

test('one probability scan survives scaling edits and invalidates for physical trajectory edits',()=>{
 const display=createFusionPlaygroundData(),initial=display(simulateFusionBeam(DEFAULT_FUSION_BEAM));
 for(const config of [{beamCurrentA:.02},{beamAreaM2:.02},{exposureS:20},{alphaDepositedFraction:.5},{acceleratorEfficiency:.4}]){
  const source=simulateFusionBeam({...DEFAULT_FUSION_BEAM,...config}),view=display(source);
  assert.equal(view.curves[0].y,initial.curves[0].y);
  assert.deepEqual(view,fusionPlaygroundData(source));
 }
 for(const config of [{beamEnergyKeV:115},{targetColumnM2:2e22},{stoppingFraction:.4},{intervals:200},
  {stoppingModel:'geant4-bragg' as const,materialColumnM2:1e21,targetColumnM2:1e21}]){
  const source=simulateFusionBeam({...DEFAULT_FUSION_BEAM,...config}),view=display(source);
  assert.notEqual(view.curves[0].y,initial.curves[0].y);
  assert.deepEqual(view,fusionPlaygroundData(source));
 }
});

