import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {JSDOM} from 'jsdom';
import {setupFuelCentrifuge} from '../src/apps/marathon/centrifuge/fuel-centrifuge-ui.js';
import {captureScenario,restoreScenario,readScenario,scenarioLink} from '../src/apps/marathon/state/scenario-state.js';
import {DEFAULT_FUEL_CENTRIFUGE,simulateFuelCentrifuge} from '../src/apps/marathon/centrifuge/fuel-centrifuge.ts';
test('species pumping obeys separate and total pressure/throughput balances and vanishing-feed limits',()=>{
 const r=simulateFuelCentrifuge({...DEFAULT_FUEL_CENTRIFUGE,pair:'the',application:'pump',lightFraction:.8});
 for(const key of ['axisPa','wallPa','upstreamPa','gasLoadPaM3S'] as const){const sum=r.pumping.species.reduce((a,s)=>a+s[key],0);assert.ok(Math.abs(sum-r.pumping[key])<=1e-12*Math.max(1,sum));}
 assert.ok(r.pumping.heavyLightSpeedRatio!>=1);
 assert.ok(r.pumping.outerLightFraction!<.8);
 for(const s of r.pumping.species){assert.ok(s.effectiveSpeedM3S!<=r.config.conductanceM3S);assert.ok(Math.abs(s.gasLoadPaM3S/s.upstreamPa-s.effectiveSpeedM3S!)<1e-14);}
 for(const lightFraction of [0,1]){const pure=simulateFuelCentrifuge({...DEFAULT_FUEL_CENTRIFUGE,lightFraction});assert.equal(pure.pumping.heavyLightSpeedRatio,null);assert.equal(pure.pumping.outerLightFraction,lightFraction);}
 const off=simulateFuelCentrifuge({...r.config,currentA:0});assert.equal(off.pumping.heavyLightSpeedRatio,1);
});
test('adding stages in a parameter scan holds feed location fixed instead of changing two inputs',()=>{
 const r=simulateFuelCentrifuge({...DEFAULT_FUEL_CENTRIFUGE,stages:6,feedStage:4});
 assert.deepEqual(r.cascades.map(p=>[p.stages,p.feedStage]),[[4,4],[5,4],[6,4]]);
 assert.equal(r.cascades.at(-1)!.recovery,r.cascade.lightRecovery);
 assert.equal(r.cascades.at(-1)!.purity,r.cascade.productLightPurity);
 assert.ok(r.cascades[1].recovery<r.cascades[0].recovery);
 const single=simulateFuelCentrifuge({...r.config,stages:1,feedStage:1});assert.equal(single.cascades.length,1);
});
