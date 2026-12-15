import test from 'node:test';
import assert from 'node:assert/strict';
import {PROJECT_ROUTES,MODEL_CASES,checkModelCase} from '../../src/studies/marathon/course/project-learning.js';

test('model choice requires a matching model and supported observable, not an attractive performance claim',()=>{
 for(const item of MODEL_CASES){
  assert.equal(checkModelCase(item.id,item.model,item.claim).passed,true);
  assert.equal(checkModelCase(item.id,item.model,'purity').passed,false);
 }
 assert.equal(checkModelCase('unsupported','gyro','orbit').passed,false);
 assert.equal(checkModelCase('equilibrium','doublewell-dynamics','profile').passed,false);
 assert.throws(()=>checkModelCase('missing','none','missing'),RangeError);
 assert.equal(new Set(PROJECT_ROUTES.map(route=>route.id)).size,5);
 for(const route of PROJECT_ROUTES)assert.ok(route.first&&route.exit&&route.prerequisite);
});


test('first-task links keep fuel accounting and material evidence before engineering',()=>{
 assert.equal(PROJECT_ROUTES.find(route=>route.id==='centrifuge')!.simulator,'/marathon.html');
 assert.equal(PROJECT_ROUTES.find(route=>route.id==='smes')!.simulator,'/smes.html');
 const materials=PROJECT_ROUTES.find(route=>route.id==='materials')!;
 assert.equal(materials.simulator,materials.lesson);
 assert.equal(materials.simulator,'/antares-materials.html#material-investigation');
 assert.match(materials.first,/assumed teaching case/);
});
