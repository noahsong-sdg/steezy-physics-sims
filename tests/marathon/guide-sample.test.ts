import test from 'node:test';
import assert from 'node:assert/strict';
import {sampleAtoms,sampleInventory} from '../../src/studies/marathon/course/guide-sample.js';

test('sample collection preserves each isotope at every integer cut',()=>{
 assert.equal(sampleAtoms.length,1000);assert.equal(sampleAtoms.filter(a=>a.light).length,76);
 assert.equal(new Set(sampleAtoms.map(a=>`${a.x},${a.y}`)).size,1000);
 const moving=sampleAtoms.filter(a=>a.order>=0);assert.equal(new Set(moving.map(a=>a.order)).size,100);
 for(let n=0;n<=100;n++){
  const s=sampleInventory(n),arrived=moving.filter(a=>a.order<n);
  assert.equal(arrived.filter(a=>a.light).length,s.light);assert.equal(arrived.filter(a=>!a.light).length,s.heavy);
  assert.equal(s.light+s.heavy,n);assert.equal(s.light+s.remainingLight,76);assert.equal(s.heavy+s.remainingHeavy,924);
 }
 assert.equal(sampleInventory(0).purity,null);assert.equal(sampleInventory(100).purity,.1);assert.equal(sampleInventory(100).recovery,10/76);
 for(const n of [-1,101,.5,NaN,Infinity])assert.throws(()=>sampleInventory(n),RangeError);
});

test('collection selects the entire inner region, including both isotopes',()=>{
 const inner=sampleAtoms.filter(a=>a.order>=0),outer=sampleAtoms.filter(a=>a.order<0);
 assert.equal(inner.length,100);assert.equal(inner.filter(a=>a.light).length,10);
 assert.equal(outer.length,900);assert.equal(outer.filter(a=>a.light).length,66);
 for(const atom of inner)assert.ok(Math.hypot(atom.x-165,atom.y-166)<49);
 for(const atom of outer)assert.ok(Math.hypot(atom.x-165,atom.y-166)>49);
 assert.equal(new Set(inner.map(a=>`${a.x+a.dx},${a.y+a.dy}`)).size,100);
 const light=inner.filter(a=>a.light);
 assert.ok(new Set(light.map(a=>Math.round((a.x+a.dx-445)/12))).size>=4,'light atoms do not form a sorted column');
 assert.ok(new Set(light.map(a=>Math.round((a.y+a.dy-114)/12))).size>=4,'light atoms do not form a sorted row');
});
