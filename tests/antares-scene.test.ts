import test from 'node:test';
import assert from 'node:assert/strict';
import {buildAntaresAssembly} from '../src/antares-scene.js';
test('assembly and particle modes expose the selected scale without hidden reactor picks',()=>{
 const model=buildAntaresAssembly();assert.equal(model.groups.size,7);
 model.view('particle',false,true);assert.ok([...model.groups.values()].every(g=>!g.visible));
 const particle=model.particle;
 assert.ok(particle.visible);
 model.view('assembly',false,true);assert.ok(!particle.visible);
 assert.ok([...model.groups.values()].every(g=>g.visible));
});
test('particle cutaway opens toward the initial camera and faces share its shell boundaries',()=>{
 const model=buildAntaresAssembly();const particle=model.particle;
 // The particle is the last root group; cover belongs to the shield group.
 assert.equal(particle.children.length,13);
 const sphere=particle.children[0] as import('three').Mesh<import('three').SphereGeometry>;
 assert.equal(sphere.geometry.parameters.phiStart,Math.PI);
 assert.equal(sphere.geometry.parameters.phiLength,1.5*Math.PI);
 for(const child of particle.children){
  const mesh=child as import('three').Mesh;const position=mesh.geometry.getAttribute('position');
  for(let i=0;i<position.count;i++)assert.ok(Number.isFinite(position.getX(i))&&Number.isFinite(position.getY(i))&&Number.isFinite(position.getZ(i)));
 }
});

test('camera framing contains every bounding corner in portrait and landscape',async()=>{
 const T=await import('three');const {fitAntaresCamera}=await import('../src/antares-scene.js');
 const model=buildAntaresAssembly();
 for(const mode of ['assembly','particle'] as const)for(const aspect of [.5,.97,1.9]){
  const bounds=mode==='particle'?new T.Box3().setFromObject(model.particle):new T.Box3().setFromObject(model.root);
  const fit=fitAntaresCamera(bounds,aspect,mode),camera=new T.PerspectiveCamera(38,aspect,.1,100);
  camera.position.copy(fit.position);camera.lookAt(fit.target);camera.updateMatrixWorld();
  for(const x of [bounds.min.x,bounds.max.x])for(const y of [bounds.min.y,bounds.max.y])for(const z of [bounds.min.z,bounds.max.z]){
   const p=new T.Vector3(x,y,z).project(camera);assert.ok(Math.abs(p.x)<1&&Math.abs(p.y)<1&&p.z>-1&&p.z<1);
  }
 }
});
