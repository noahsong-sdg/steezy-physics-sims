import test from 'node:test';
import assert from 'node:assert/strict';
import {viewExampleFrame} from '../../src/studies/marathon/course/guide-views.js';
import {viewExampleData} from '../../src/studies/marathon/course/readers/guide-view-data.js';
import {DEFAULT_FUEL_CENTRIFUGE,simulateFuelCentrifuge} from '../../src/studies/marathon/centrifuge/fuel-centrifuge.js';
import {simulateFuelTransport,sampleFuelTransport} from '../../src/studies/marathon/centrifuge/fuel-transport.js';
const data=viewExampleData();

test('gas-view examples use the existing coupled solver and a separate final bulk reference',()=>{
 const rotor=simulateFuelCentrifuge({...DEFAULT_FUEL_CENTRIFUGE,currentA:.06}),transport=simulateFuelTransport(rotor);
 for(const time of [0,.25,1]){
  const actual=viewExampleFrame(data,time),expected=sampleFuelTransport(transport,time);
  assert.deepEqual(actual.cdf,[expected.lightCDF,expected.heavyCDF]);
  assert.equal(actual.ion,expected.ionRadS*.12);assert.equal(actual.gas,expected.neutralRadS*.12);
  assert.equal(actual.ionPhase,expected.ionPhaseRad);assert.equal(actual.gasPhase,expected.neutralPhaseRad);
 }
 assert.equal(data.reference.gas,rotor.samples.at(-1)!.neutralMS);
 assert.notEqual(data.reference.gas,data.frames.at(-1)!.gas,'bulk and changing-inertia references must stay separate');
 for(const time of [.007,.137,.999])for(const cdf of viewExampleFrame(data,time).cdf){
  assert.equal(cdf[0],0);assert.ok(Math.abs(cdf.at(-1)!-1)<1e-12);
  for(let i=1;i<cdf.length;i++)assert.ok(cdf[i]>=cdf[i-1]);
 }
});
