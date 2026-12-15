import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {surfaceState} from '../../src/studies/marathon/view/surface-state.js';
import {buildSurfaceOverlay,releaseSurfaceGroup,surfaceColour} from '../../src/studies/marathon/view/surface-layer.js';
import {screenSpacePointHit} from '../../src/studies/marathon/view/apparatus-viewer.js';
import {DEFAULT_CONFIG,simulate} from '../../src/studies/marathon/reference/physics.js';
import {DEFAULT_COUPLED_TARGET,simulateCoupledTarget} from '../../src/studies/marathon/beam/coupled-target.js';
import {DEFAULT_FUSION_BEAM} from '../../src/studies/marathon/beam/fusion-reactor.js';
import {modelComponents} from '../../src/studies/marathon/reference/tutorial-insights.js';
import {buildEngineeringGeometry} from '../../src/studies/marathon/view/engineering-geometry.js';

const config={...DEFAULT_CONFIG,length:.02,particlesPerSpecies:4,dt:2e-8,duration:1e-5};
const packet=()=>surfaceState({model:'rotating',settings:config,result:simulate(config),acceptedModel:'rotating',acceptedSettings:config});
function ready(){const p=packet();assert.equal(p.status,'ready');return (p as any).snapshot;}
test('tracks and impacts use actual positions and all events, with no invented radial-event locations',()=>{
 const s=ready(),tracks=buildSurfaceOverlay(s,'','tracks');assert.equal(tracks.children.length,s.tracks.length);
 const p=(tracks.children[0] as THREE.Line).geometry.getAttribute('position');
 for(let i=0;i<3;i++)assert.ok(Math.abs(p.array[i]-s.tracks[0].positionsM[0][i])<1e-7);
 const impacts=buildSurfaceOverlay(s,'','impacts'),points=impacts.children[0] as THREE.Points;
 assert.equal(impacts.children.length,1);assert.equal(points.geometry.getAttribute('position').count,s.impacts.length);
 const radial={...s,impacts:s.impacts.map((e:any)=>({...e,positionM:undefined,radiusM:.1,scope:'radial-event-only'}))};
 const missing=buildSurfaceOverlay(radial,'','impacts');assert.equal(missing.children.length,0);
 for(const g of [tracks,impacts,missing])releaseSurfaceGroup(g);
});

test('all engineering parts are inspectable and illustrative construction is separate from numerical surfaces',()=>{
 for(const mode of ['rotating','icr','centrifuge','gyro','doublewell','doublewell-dynamics','curved']){
  const m=buildEngineeringGeometry({mode,radiusM:.2,lengthM:1,curvatureRadiusM:2,boundary:'open'}),ids=new Set(modelComponents(mode).map(c=>c.id));
  m.group.traverse((node:any)=>{if(node.isMesh){assert.ok(ids.has(node.userData.componentId),`${mode}: ${node.name}`);assert.ok(node.userData.geometryBasis);assert.ok(node.userData.materialBasis);}});m.dispose();
 }
});

test('a 5px impact is rejected outside its screen footprint independent of physical apparatus scale',()=>{
 for(const distance of [.001,1,100]){
  const camera=new THREE.PerspectiveCamera(35,4/3,distance/100,distance*10);camera.position.z=distance;camera.lookAt(0,0,0);camera.updateMatrixWorld();
  const points=new THREE.Points(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0,0,0)]));points.updateMatrixWorld();
  const hit={object:points,index:0};assert.equal(screenSpacePointHit(hit,camera,new THREE.Vector2(0,0),{width:800,height:600}),true);
  assert.equal(screenSpacePointHit(hit,camera,new THREE.Vector2(.02,0),{width:800,height:600}),false);
  points.geometry.dispose();(points.material as THREE.Material).dispose();
 }
});

test('accepted orbit overlay preserves batched SI supports and exact numerical colors',()=>{
 const s=ready(),overlay=buildSurfaceOverlay(s,s.fields[0].id);
 try{
  assert.equal(overlay.children.length,1);const mesh=overlay.children[0] as THREE.Mesh;
  const field=s.fields[0],samples=mesh.geometry.getAttribute('sampleIndex'),positions=mesh.geometry.getAttribute('position'),colors=mesh.geometry.getAttribute('color');
  const sample=20,vertex=Array.from(samples.array).findIndex(value=>value===sample);assert.ok(vertex>=0);
  const expected=surfaceColour(field.values[sample],field.domain).toArray();
  for(let axis=0;axis<3;axis++)assert.ok(Math.abs(colors.array[vertex*3+axis]-expected[axis])<1e-6);
  assert.ok(Math.abs(positions.getZ(vertex)-config.length/2)<1e-8);
 }finally{releaseSurfaceGroup(overlay);}
});

test('beam-target backing overlay retains the true film contact and backing extent',()=>{
 const source={...DEFAULT_FUSION_BEAM,beamCurrentA:0,stoppingModel:'geant4-bragg' as const,materialColumnM2:1e22,exposureS:.001};
 const c={...DEFAULT_COUPLED_TARGET,depthCells:4,backingCells:2,samples:10,cooldownS:0,maxStepS:.001};
 const result=simulateCoupledTarget(source,c),state=surfaceState({model:'beam-target',settings:c,result,acceptedModel:'beam-target',acceptedSettings:c,selectedState:result.final,source,acceptedSource:source});
 assert.equal(state.status,'ready');if(state.status!=='ready')return;
 const overlay=buildSurfaceOverlay(state.snapshot,'temperature-backing');
 try{
  const mesh=overlay.children[0] as THREE.Mesh;mesh.geometry.computeBoundingBox();const bounds=mesh.geometry.boundingBox!;
  assert.ok(Math.abs(bounds.min.z-c.filmThicknessM)<1e-9);assert.ok(Math.abs(bounds.max.z-c.filmThicknessM-c.backingThicknessM)<1e-9);
 }finally{releaseSurfaceGroup(overlay);}
});
