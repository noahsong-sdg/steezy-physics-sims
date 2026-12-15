import test from 'node:test';
import assert from 'node:assert/strict';
import {guideExperiments} from '../../src/studies/marathon/course/guide-topics.js';
import {guideExample,type GuideExampleKey} from '../../src/studies/marathon/course/guide-examples.js';
import {validateScenario,type Scenario} from '../../src/studies/marathon/state/scenario-state.js';

const defaults:Scenario={version:2,level:'2',controls:{'fuel-currentA':.03,'fuel-durationS':1,'fuel-gasK':500,'fuel-application':'enrichment','fuel-pair':'lithium','fuel-thermal-enabled':false,'fuel-thermal-model':'lumped','fuel-thermal-gasModel':'lumped','fuel-thermal-resolution':'interactive','fuel-thermal-coolantK':500,'fuel-failure-pressurePa':1000}};

test('all twelve examples are validated complete copies of the same default input set',()=>{
 const before=structuredClone(defaults);
 for(const key of Object.keys(guideExperiments) as GuideExampleKey[]){
  const scenario=guideExample(key,defaults);validateScenario(scenario);
  for(const id of Object.keys(defaults.controls))assert.ok(Object.hasOwn(scenario.controls,id),`${key}: ${id}`);
  assert.equal(scenario.controls['fuel-gasK'],500);assert.equal(scenario.controls['fuel-failure-pressurePa'],1000);
  if(key==='beamSource'||key==='beamTarget'){
   assert.equal(scenario.version,2);assert.equal(scenario.controls['marathon-apparatus'],'source');assert.equal(scenario.controls['fusion-stopping-model'],'geant4-bragg');
  }else{
   assert.equal(scenario.version,3);if(scenario.version===3)assert.deepEqual(scenario.fuelRun,{initialCurrentA:.03,events:[],mode:'transport',timeS:0});
  }
  scenario.controls['fuel-gasK']=999;
 }
 assert.deepEqual(defaults,before);
 assert.equal(guideExample('spatialHeatExperiment',defaults).controls['fuel-thermal-enabled'],true);
 assert.equal(guideExample('spatialHeatExperiment',defaults).controls['fuel-thermal-gasModel'],'spatial');
 assert.equal(guideExample('pumpingExperiment',defaults).controls['fuel-application'],'pump');
});
