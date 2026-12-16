import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {readFileSync} from 'node:fs';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {componentId} from '../../src/studies/marathon/view/apparatus-viewer.js';
import {modelComponents} from '../../src/studies/marathon/reference/tutorial-insights.ts';
import {fusionComponents} from '../../src/studies/marathon/view/component-catalog.ts';
import {blanketComponents} from '../../src/studies/marathon/beam/blanket-reference.ts';

const manifest=JSON.parse(readFileSync(new URL('../../web-assets/renders/manifest.json',import.meta.url),'utf8'));
test('every apparatus is a self-contained Blender GLB with actual finite PBR mesh geometry',async()=>{
 const paths=new Set<string>();
 for(const [mode,asset]of Object.entries<any>(manifest.assets)){
  assert.match(asset.model,/^\/models\/[a-z-]+\.glb$/);paths.add(asset.model);
  const bytes=readFileSync(new URL(`../../web-assets${asset.model}`,import.meta.url));
  assert.equal(bytes.readUInt32LE(0),0x46546c67);assert.equal(bytes.readUInt32LE(4),2);assert.equal(bytes.readUInt32LE(8),bytes.length);
  assert.equal(bytes.readUInt32LE(16),0x4e4f534a);
  const json=JSON.parse(bytes.subarray(20,20+bytes.readUInt32LE(12)).toString());
  assert.equal(json.asset.version,'2.0');assert.match(json.asset.generator,/Blender|glTF-Transform/);
  assert.ok(json.meshes.length>0);assert.equal(json.cameras?.length??0,0);
  for(const buffer of json.buffers)assert.equal(buffer.uri,undefined,'GLB must not depend on external buffers');
  for(const image of json.images??[])assert.equal(image.uri,undefined,'GLB must not depend on external images');
  await MeshoptDecoder.ready;
  const loader=new GLTFLoader();loader.setMeshoptDecoder(MeshoptDecoder);
  const gltf=await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'');
  const ids=new Set<string>();let meshes=0;
  gltf.scene.traverse((node:any)=>{
   assert.equal(node.isLight??false,false);assert.doesNotMatch(node.name,/studio floor|studio surface/i);
   if(!node.isMesh)return;meshes++;const id=componentId(node);assert.ok(id,`${mode}: ${node.name} missing component metadata`);ids.add(id!);
   const position=node.geometry.getAttribute('position'),normal=node.geometry.getAttribute('normal');assert.ok(position.count>=3);assert.ok(normal);
   for(let i=0;i<position.array.length;i++)assert.ok(Number.isFinite(position.array[i]));
   for(let i=0;i<normal.count;i++)assert.ok(Math.abs(new THREE.Vector3().fromBufferAttribute(normal,i).length()-1)<.02,'unit surface normals');
   for(const material of Array.isArray(node.material)?node.material:[node.material]){
    assert.ok(material.isMeshStandardMaterial);assert.ok(material.metalness>=0&&material.metalness<=1);assert.ok(material.roughness>=0&&material.roughness<=1);
   }
  });
  assert.ok(meshes>0);assert.deepEqual([...ids].sort(),[...asset.modelMeshComponentIds].sort());
  assert.deepEqual([...new Set([...asset.modelMeshComponentIds,...asset.modelRegionComponentIds])].sort(),[...asset.componentIds].sort());
  const catalogue=mode==='beam-target'?fusionComponents:mode==='blanket'?blanketComponents:modelComponents(mode);
  for(const id of ids)assert.ok(catalogue.some(c=>c.id===id),`${mode}: uninspectable mesh component ${id}`);
  const box=new THREE.Box3().setFromObject(gltf.scene),min=box.min.toArray(),max=box.max.toArray();
  for(let axis=0;axis<3;axis++){
   assert.ok(Number.isFinite(min[axis])&&Number.isFinite(max[axis]));assert.ok(max[axis]>min[axis]);
   assert.ok(Math.abs(min[axis]-asset.modelBounds.min[axis])<2e-3,`${mode} bounds minimum`);
   assert.ok(Math.abs(max[axis]-asset.modelBounds.max[axis])<2e-3,`${mode} bounds maximum`);
  }
  const geometries=new Set<any>(),materials=new Set<any>();gltf.scene.traverse((node:any)=>{if(node.geometry)geometries.add(node.geometry);for(const material of node.material?Array.isArray(node.material)?node.material:[node.material]:[])materials.add(material);});
  geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());
 }
 assert.equal(paths.size,1);assert.ok(paths.has('/models/beam-target.glb'));
});

