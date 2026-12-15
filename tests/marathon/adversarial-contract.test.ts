import test from 'node:test';
import assert from 'node:assert/strict';
import {DEFAULT_FUSION_BEAM,simulateFusionBeam} from '../../src/studies/marathon/beam/fusion-reactor.js';
import {fusionPlaygroundData} from '../../src/studies/marathon/beam/fusion-playground.js';
import {simulateTargetLoading,type LoadingSource} from '../../scientific/reference-models/marathon/target-loading.js';
import {E_CHARGE} from '../../src/studies/marathon/reference/physics.js';

const depleted:LoadingSource={config:{targetColumnM2:0,beamAreaM2:1e-4,exposureS:1},
 siteColumnM2:1e21,unitLoadingOpticalDepth:1e-5,particleRateS:1e17};

test('neutron readouts and scan axes identify the computed D–T channel',()=>{
 const r=simulateFusionBeam(DEFAULT_FUSION_BEAM),display=fusionPlaygroundData(r);
 const [label,rate,unit]=display.metrics.find(([label])=>/neutron/i.test(String(label)))!;
 assert.match(String(label),/D–T/);assert.equal(rate,r.neutronRateS);assert.equal(unit,'s⁻¹');
 const yieldCurve=display.curves.find(curve=>/neutron/i.test(curve.yLabel))!;
 assert.match(yieldCurve.yLabel,/D–T/);
 assert.ok(Math.abs(r.neutronRateS/(r.config.beamCurrentA/E_CHARGE*r.fusionProbability)-1)<1e-14);
});

test('fully deuterated fixed sites have zero modeled D–T yield, with explicit channel labels',()=>{
 const r=simulateTargetLoading(depleted,{replacementProbability:1,intervals:10});
 assert.equal(r.final.deuteriumFraction,1);assert.equal(r.final.tritiumFraction,0);
 assert.equal(r.final.neutronRateS,0);assert.equal(r.final.cumulativeNeutrons,0);
 for(const curve of r.curves.slice(3)){assert.match(curve.label,/D–T/);assert.match(curve.yLabel,/D–T/);}
 assert.match(r.curves[3].yLabel,/s⁻¹/);assert.doesNotMatch(r.curves[4].yLabel,/s⁻¹/);
 assert.match(r.assumptions.join(' '),/D–D reactions/);
});
