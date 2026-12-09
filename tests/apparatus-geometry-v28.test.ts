import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';

async function apparatus(mode:string){
 const bytes=readFileSync(new URL(`../web-assets/models/${mode}.glb`,import.meta.url));
 const {scene}=await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'');
 scene.updateWorldMatrix(true,true);
 return scene;
}
function meshBounds(scene:THREE.Object3D,name:RegExp){
 const nodes:THREE.Object3D[]=[];
 scene.traverse(node=>{if((node as THREE.Mesh).isMesh&&name.test(node.name))nodes.push(node);});
 assert.equal(nodes.length,1,`expected one ${name} mesh`);
 return new THREE.Box3().setFromObject(nodes[0]);
}
function meshNodes(scene:THREE.Object3D,name:RegExp){
 const nodes:THREE.Mesh[]=[];
 scene.traverse(node=>{if((node as THREE.Mesh).isMesh&&name.test(node.name))nodes.push(node as THREE.Mesh);});
 assert.ok(nodes.length>0,`expected ${name} meshes`);return nodes;
}
function dispose(scene:THREE.Object3D){
 scene.traverse(node=>{
  const mesh=node as THREE.Mesh;if(!mesh.isMesh)return;
  mesh.geometry.dispose();for(const material of Array.isArray(mesh.material)?mesh.material:[mesh.material])material.dispose();
 });
}
const tolerance=1e-5;
test('LiT layer contacts its cooled backing and fits on the exposed backing face',async t=>{
 const scene=await apparatus('beam-target');t.after(()=>dispose(scene));
 const target=meshBounds(scene,/^LiT_layer/),backing=meshBounds(scene,/^Copper_target_backing$/);
 assert.ok(Math.abs(target.max.x-backing.min.x)<tolerance,'target rear face must contact backing front face');
 assert.ok(target.min.x<backing.min.x,'target must face the incident beam');
 for(const axis of ['y','z'] as const){
  assert.ok(target.min[axis]>=backing.min[axis]-tolerance);
  assert.ok(target.max[axis]<=backing.max[axis]+tolerance);
 }
});

test('beam-target cooling lines join the cover, elbow runs and risers',async t=>{
 const scene=await apparatus('beam-target');t.after(()=>dispose(scene));
 const backing=meshBounds(scene,/^Copper_target_backing$/),cover=meshBounds(scene,/^Coolant_channel_cover$/);
 assert.ok(Math.abs(backing.max.x-cover.min.x)<tolerance,'coolant cover must seat on backing');
 const lines=meshNodes(scene,/^Coolant_line(?:\d+)?$/),elbows=meshNodes(scene,/^Coolant_elbow_run(?:\d+)?$/),risers=meshNodes(scene,/^Coolant_riser(?:\d+)?$/);
 assert.equal(lines.length,2);assert.equal(elbows.length,2);assert.equal(risers.length,2);
 for(const line of lines){
  const bounds=new THREE.Box3().setFromObject(line),center=bounds.getCenter(new THREE.Vector3());
  assert.ok(Math.abs(bounds.min.x-cover.max.x)<tolerance,'coolant line must contact cover');
  const elbow=elbows.map(n=>new THREE.Box3().setFromObject(n)).find(b=>Math.abs(b.getCenter(new THREE.Vector3()).y-center.y)<tolerance);
  assert.ok(elbow);assert.ok(Math.abs(bounds.max.x-elbow.min.x)<tolerance,'line and elbow must share an end plane');
  assert.ok(risers.some(n=>new THREE.Box3().setFromObject(n).intersectsBox(elbow)),'elbow must join a riser');
 }
});

test('beam-target source flange and stand parts meet their mating surfaces',async t=>{
 const scene=await apparatus('beam-target');t.after(()=>dispose(scene));
 const chamber=meshBounds(scene,/^Source_chamber$/),flange=meshBounds(scene,/^Source_flange$/);
 assert.ok(flange.min.x<=chamber.max.x+tolerance&&flange.max.x>=chamber.max.x-tolerance,'source flange must contact chamber end');
 const cradles=meshNodes(scene,/^Beamline_stand_cradle(?:\d+)?$/),posts=meshNodes(scene,/^Beamline_stand_post(?:\d+)?$/),feet=meshNodes(scene,/^Beamline_stand_foot(?:\d+)?$/);
 assert.equal(cradles.length,4);assert.equal(posts.length,8);assert.equal(feet.length,4);
 const supports=meshNodes(scene,/^(?:Source_chamber|Grading_ring(?:\d+)?|Focusing_solenoid_former(?:\d+)?|Target_chamber|Drift_tube)$/).map(n=>new THREE.Box3().setFromObject(n));
 for(const cradle of cradles){
  const pad=new THREE.Box3().setFromObject(cradle),x=pad.getCenter(new THREE.Vector3()).x;
  const foot=feet.map(n=>new THREE.Box3().setFromObject(n)).find(b=>Math.abs(b.getCenter(new THREE.Vector3()).x-x)<tolerance);assert.ok(foot);
  const pair=posts.map(n=>new THREE.Box3().setFromObject(n)).filter(b=>Math.abs(b.getCenter(new THREE.Vector3()).x-x)<tolerance);assert.equal(pair.length,2);
  for(const post of pair){assert.ok(Math.abs(post.min.y-foot.max.y)<tolerance,'post must seat on foot');assert.ok(Math.abs(post.max.y-pad.min.y)<tolerance,'post must reach cradle');}
  assert.ok(supports.some(b=>b.min.x<=pad.max.x&&b.max.x>=pad.min.x&&Math.abs(pad.max.y-b.min.y)<tolerance),'cradle must reach supported hardware');
 }
 const feed=meshBounds(scene,/^Deuterium_gas_feed$/);
 assert.ok(feed.min.x>=chamber.min.x&&feed.max.x<=chamber.max.x);
 assert.ok(feed.max.y>=chamber.min.y-tolerance&&feed.min.y<chamber.min.y,'gas feed must reach source wall');
});
