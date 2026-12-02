import test from 'node:test';
import assert from 'node:assert/strict';
import {studiesPage} from '../scripts/documentation-page.mjs';
import {PROJECT_ROUTES,MODEL_CASES,checkModelCase} from '../src/project-learning.js';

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

test('published study links use maintained routes instead of retired machine levels',()=>{
 const canonical=new Set(['/marathon.html','/smes.html','/antares-reactor.html','/antares-materials.html']);
 for(const route of PROJECT_ROUTES){
  assert.ok(canonical.has(new URL(route.simulator,'https://example.test').pathname));
  assert.ok(!route.simulator.includes('level='));
 }
 const output=studiesPage();
 assert.doesNotMatch(output,/href="[^"]*(?:[?&]level=|laurelin\.html)/);
 for(const href of ['/marathon.html','/marathon.html?machine=source','/smes.html','/antares.html'])assert.ok(output.includes(`href="${href}"`));
});
