import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';

async function apparatus(mode:string){
 const bytes=readFileSync(new URL(`../../web-assets/models/${mode}.glb`,import.meta.url));
 await MeshoptDecoder.ready;
 const loader=new GLTFLoader();loader.setMeshoptDecoder(MeshoptDecoder);
 const {scene}=await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'');
 scene.updateWorldMatrix(true,true);
 return scene;
}

function componentBounds(scene:THREE.Object3D,id:string){
 const box=new THREE.Box3();
 let count=0;
 scene.traverse(node=>{
  const mesh=node as THREE.Mesh;
  if(!mesh.isMesh||mesh.userData?.componentId!==id)return;
  box.expandByObject(mesh);
  count++;
 });
 assert.ok(count>0,`expected meshes for component ${id}`);
 return box;
}

function dispose(scene:THREE.Object3D){
 scene.traverse(node=>{
  const mesh=node as THREE.Mesh;if(!mesh.isMesh)return;
  mesh.geometry.dispose();
  for(const material of Array.isArray(mesh.material)?mesh.material:[mesh.material])material.dispose();
 });
}

test('IPR 14-MeV accelerator GLB matches published deck, insulator, and beamline elevation',async t=>{
 const scene=await apparatus('beam-target');t.after(()=>dispose(scene));
 const support=componentBounds(scene,'hv-support');
 const deck=componentBounds(scene,'hv-deck');
 const column=componentBounds(scene,'accel-column');
 const target=componentBounds(scene,'tritium-target');

 // Insulators seat on hall floor (y=0) and support the HV deck at y ~ 1.205 m
 assert.ok(Math.abs(support.min.y)<0.01,'insulators must seat on hall floor y=0');
 assert.ok(Math.abs(support.max.y-1.195)<0.05,'insulator top flange meets 1205 mm deck height');
 assert.ok(deck.max.y>3.7&&deck.max.y<3.95,'HV deck corona cage height matches ~3857 mm');
 // Acceleration column & rotating TiT target center on the 2818 mm beamline reference plane
 const colCenterY=(column.min.y+column.max.y)/2;
 assert.ok(Math.abs(colCenterY-2.818)<0.06,`NEC column axis must sit near 2.818 m (got ${colCenterY})`);
 assert.ok(target.max.y>2.818&&target.min.y<2.818,'rotating target spans 2.818 m beam axis');
});

test('IPR 14-MeV accelerator subsystems follow physical L-shaped beamline order',async t=>{
 const scene=await apparatus('beam-target');t.after(()=>dispose(scene));
 const iso=componentBounds(scene,'isolation-transformer');
 const hvps=componentBounds(scene,'hvps');
 const ecris=componentBounds(scene,'ecris');
 const bend=componentBounds(scene,'bending-magnet');
 const lebtQ=componentBounds(scene,'lebt-quads');
 const col=componentBounds(scene,'accel-column');
 const mebtQ=componentBounds(scene,'mebt-quads');
 const sw=componentBounds(scene,'switching-magnet');
 const target=componentBounds(scene,'tritium-target');

 const cx=(b:THREE.Box3)=>(b.min.x+b.max.x)/2;
 assert.ok(cx(iso)<cx(bend),'isolation transformers stand behind HV deck');
 assert.ok(cx(hvps)<cx(bend),'HVPS stands behind HV deck');
 assert.ok(ecris.min.z<-1.2&&bend.max.z>-0.2,'ECRIS enters 90-degree magnet laterally from -Z');
 assert.ok(cx(bend)<cx(lebtQ)&&cx(lebtQ)<cx(col)&&cx(col)<cx(mebtQ)&&cx(mebtQ)<cx(sw)&&cx(sw)<cx(target),
  'beamline stations must progress monotonically from 90-degree magnet through NEC column to rotating TiT target');
});
