import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {DEFAULT_FUEL_CENTRIFUGE,simulateFuelCentrifuge} from '../../src/studies/marathon/centrifuge/fuel-centrifuge.js';
import {DEFAULT_FUEL_THERMAL,simulateFuelOperation} from '../../src/studies/marathon/centrifuge/fuel-operation.js';
import {sampleFuelTransport,simulateFuelTransport} from '../../src/studies/marathon/centrifuge/fuel-transport.js';
import {createFuelMotion,fuelMotionState} from '../../src/studies/marathon/centrifuge/fuel-motion.js';
import {sampleFuelField} from '../../src/studies/marathon/centrifuge/fuel-scene-tools.js';
import {comparisonDomain} from '../../src/studies/marathon/centrifuge/fuel-experiments.js';
import * as geometry from '../../src/studies/marathon/centrifuge/fuel-centrifuge-geometry.js';

test('hidden tracers retain accepted clocks without geometry writes and refresh on reveal',()=>{
 const rotor=simulateFuelCentrifuge({...DEFAULT_FUEL_CENTRIFUGE,currentA:.06});
 const result={...rotor,transport:simulateFuelTransport(rotor,{cells:64,steps:256})};
 const motion=createFuelMotion(result),reference=createFuelMotion(result);
 const attributes=(value:any)=>{const found:THREE.BufferAttribute[]=[];value.group.traverse((o:any)=>{if(o.geometry)found.push(o.geometry.attributes.position);});return found;};
 try{
  motion.update(.1,'transport');
  for(const [mode,time] of [['transport',.7],['equilibrium',.8]] as const){
   const before=attributes(motion).map(a=>({attribute:a,version:a.version,array:a.array.slice()}));
   motion.group.visible=false;
   const state=motion.update(time,mode,.0123),expected=fuelMotionState(result,time,mode);
   assert.deepEqual(state,{...expected,secondsPerScreenSecond:.0123});
   assert.notEqual(state.phases.neutral,fuelMotionState(result,.1,'transport').phases.neutral);
   for(const item of before){assert.equal(item.attribute.version,item.version);assert.deepEqual(item.attribute.array,item.array);}
   motion.group.visible=true;motion.update(time,mode,.0123);reference.update(time,mode,.0123);
   const actual=attributes(motion),wanted=attributes(reference);assert.equal(actual.length,wanted.length);
   for(let i=0;i<actual.length;i++)assert.deepEqual(actual[i].array,wanted[i].array);
  }
 }finally{
  for(const value of [motion,reference])value.group.traverse((o:any)=>{o.geometry?.dispose();o.material?.map?.dispose();o.material?.dispose();});
 }
});

test('hardware temperature metadata and sampled fields follow accepted thermal inputs',()=>{
 const rotor=simulateFuelCentrifuge(DEFAULT_FUEL_CENTRIFUGE);
 for(const enabled of [false,true]){
  const result={...rotor,transport:simulateFuelOperation(rotor,{schemaVersion:1,events:[],thermal:{...DEFAULT_FUEL_THERMAL,enabled}},{cells:8,steps:16})};
  const built=geometry.buildFuelCentrifugeGeometry({config:result.config,result});
  try{
   const liner=built.scene.getObjectByName('Lithium refractory sub-vessel')!;
   assert.equal(liner.userData.temperatureK,result.config.linerK);
   const s=result.transport.snapshots.at(-1)!;
   assert.equal(sampleFuelField(result,0,s).scope,'Coupled rotor and radial transport · reflecting wall');
  }finally{built.scene.traverse((o:any)=>{o.geometry?.dispose();for(const material of o.material?Array.isArray(o.material)?o.material:[o.material]:[])material.dispose();});}
 }
});

test('resolved rotation clock includes accepted checkpoint-only current-pulse speed peaks',()=>{
 const rotor=simulateFuelCentrifuge({...DEFAULT_FUEL_CENTRIFUGE,currentA:0});
 const transport=simulateFuelOperation(rotor,{schemaVersion:1,events:[{timeS:0,currentA:.06},{timeS:.2,currentA:0}]},{cells:16,steps:64});
 const endpoints=[transport.snapshots[0],transport.snapshots.at(-1)!];
 const full={...rotor,transport:{...transport,snapshots:endpoints}},state=fuelMotionState(full,0,'transport');
 const peak=Math.max(...transport.checkpoints!.flatMap(s=>[Math.abs(s.ionRadS),Math.abs(s.neutralRadS)]));
 const endpointPeak=Math.max(...endpoints.flatMap(s=>[Math.abs(s.ionRadS),Math.abs(s.neutralRadS)]));
 assert.ok(peak>endpointPeak*1.1,'pulse peak is absent from the compact plotting snapshots');
 assert.ok(peak*state.secondsPerScreenSecond<=1.8*(1+1e-12));
 const neutralPeak=Math.max(...transport.checkpoints!.map(s=>Math.abs(s.neutralRadS)))*rotor.config.radiusM;
 assert.ok(neutralPeak>Math.max(...endpoints.map(s=>Math.abs(s.neutralRadS)))*rotor.config.radiusM*1.1);
 assert.equal(comparisonDomain([full],'speed')[1],neutralPeak,'the fixed color range must include a pulse peak omitted from plotting snapshots');
 // Equivalent older recorders stored every accepted state as a snapshot.
 // Removing refined checkpoints while keeping only compact plotting snapshots
 // deliberately discards extrema and cannot preserve their original range.
 const legacy={...rotor,transport:{...transport,checkpoints:undefined,
  snapshots:transport.checkpoints!.map(s=>sampleFuelTransport(transport,s.timeS))}};
 assert.equal(fuelMotionState(legacy,0,'transport').secondsPerScreenSecond,fuelMotionState({...rotor,transport},0,'transport').secondsPerScreenSecond);
 for(const layer of ['speed','density'] as const)assert.deepEqual(comparisonDomain([legacy],layer),comparisonDomain([{...rotor,transport}],layer));
 const compact={...rotor,transport:{...transport,checkpoints:undefined}};
 const retainedPeak=Math.max(...transport.snapshots.map(s=>Math.abs(s.neutralRadS)))*rotor.config.radiusM;
 assert.ok(comparisonDomain([compact],'speed')[1]>=retainedPeak);
 assert.ok(comparisonDomain([compact],'speed')[1]<=comparisonDomain([full],'speed')[1]);
});
