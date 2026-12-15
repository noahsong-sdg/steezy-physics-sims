import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createAssemblyLayout} from '../../src/studies/marathon/view/assembly-layout.js';

function assembly(){
 const root=new THREE.Group(),module=new THREE.Group();root.rotation.y=.7;root.position.set(-.4,.2,.1);
 module.scale.set(2,.7,1.3);module.rotation.z=.3;root.add(module);
 const material=new THREE.MeshStandardMaterial({color:0x7e8b8e});
 function part(id:string,z:number,parent:THREE.Object3D=root){
  const mesh=new THREE.Mesh(new THREE.BoxGeometry(.2,.2,.1),material);mesh.userData.componentId=id;mesh.position.z=z;parent.add(mesh);return mesh;
 }
 const vessel=part('vessel',0),coils=part('coils',.6,module),electrodes=part('electrodes',1);
 const gas=part('slice',.5);gas.userData.quantitativeOnly=true;gas.layers.mask=3;
 const motion=new THREE.Group();motion.userData.nonPickable=true;root.add(motion);
 const tracer=part('coils',.5,motion);
 return {root,vessel,coils,electrodes,gas,tracer};
}

test('exploded layout moves owned hardware in nested SI frames and restores every position and layer',()=>{
 const a=assembly(),meshes=[a.vessel,a.coils,a.electrodes,a.gas,a.tracer];
 const positions=meshes.map(m=>m.position.clone()),vertices=meshes.map(m=>Array.from(m.geometry.getAttribute('position').array));
 const layout=createAssemblyLayout(a.root);assert.equal(layout.has('coils'),true);assert.equal(layout.has('slice'),false);
 layout.apply(.5);assert.ok(a.coils.position.distanceTo(positions[1])>0);assert.equal(a.gas.layers.mask,0);
 assert.deepEqual(a.gas.position,positions[3]);assert.deepEqual(a.tracer.position,positions[4]);
 layout.apply(1);const end=a.coils.position.clone();layout.apply(1);assert.deepEqual(a.coils.position,end,'no incremental drift');
 for(const mesh of [a.vessel,a.coils,a.electrodes]){
  const bounds=new THREE.Box3().setFromObject(mesh);
  assert.ok(layout.bounds.clone().expandByScalar(1e-9).containsBox(bounds),'camera bounds include every separated part');
 }
 layout.apply(0);meshes.forEach((m,i)=>{assert.deepEqual(m.position,positions[i]);assert.deepEqual(Array.from(m.geometry.getAttribute('position').array),vertices[i]);});
 assert.equal(a.gas.layers.mask,3);assert.equal(a.tracer.layers.mask,1);
});
