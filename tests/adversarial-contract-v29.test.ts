import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {JSDOM} from 'jsdom';
import {DEFAULT_FUSION_BEAM,simulateFusionBeam} from '../src/apps/marathon/beam/fusion-reactor.js';
import {fusionPlaygroundData} from '../src/apps/marathon/beam/fusion-playground.js';
import {simulateTargetLoading,type LoadingSource} from '../src/apps/marathon/beam/target-loading.js';
import {setupFusionLaboratory} from '../src/apps/marathon/beam/fusion-ui.js';
import {E_CHARGE} from '../src/apps/marathon/reference/physics.js';

// Production HTML + producers in a synthetic DOM. No page/network requests,
// browser rendering, worker or GPU are exercised by these source-level tests.
function dom(t:{after:(fn:()=>void)=>void}){
 const page=new JSDOM(readFileSync('index.html','utf8'));
 const prior=Object.getOwnPropertyDescriptor(globalThis,'document');
 Object.defineProperty(globalThis,'document',{configurable:true,value:page.window.document});
 t.after(()=>{page.window.close();if(prior)Object.defineProperty(globalThis,'document',prior);else delete (globalThis as {document?:unknown}).document;});
 const document=page.window.document;
 return {document,event:(id:string,type:string)=>document.getElementById(id)!.dispatchEvent(new page.window.Event(type))};
}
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
