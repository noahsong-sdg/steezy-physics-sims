import test from 'node:test';
import assert from 'node:assert/strict';
import {readScenario,scenarioLink} from '../../src/studies/marathon/state/scenario-state.js';

test('unknown ids, cross-playground ids, stale versions and oversized links fail closed',()=>{
 const base={version:2,level:'2',controls:{'fusion-beam-enabled':false}};
 for(const invalid of [{...base,version:3},{...base,level:'toString'},{...base,controls:1},{...base,controls:{'field':.1}},{...base,controls:{'fusion-injected-script':'bad'}},{...base,controls:{'fusion-beamEnergyKeV':{}}}]){
  const search=new URLSearchParams({level:'2',v:'2',scenario:JSON.stringify(invalid)}).toString();assert.equal(readScenario('?'+search).invalid,true);
 }
 assert.equal(readScenario('?v=1&scenario={}').invalid,true);
 assert.equal(readScenario('?v=2&level=2&scenario='+ 'a'.repeat(25000)).invalid,true);
 assert.deepEqual(readScenario('?v=1&field=.15'),{scenario:null,invalid:false});
});
test('v3 centrifuge links preserve bounded drive histories and reject malformed histories',()=>{
 const scenario={version:3,level:'2',controls:{'marathon-apparatus':'centrifuge','fuel-currentA':0,'fuel-durationS':2},fuelRun:{initialCurrentA:.03,events:[{timeS:1,currentA:0}],mode:'transport',timeS:1}};
 const url=scenarioLink('https://example.org/',scenario);
 assert.equal(new URL(url).searchParams.get('v'),'3');
 assert.deepEqual(readScenario(new URL(url).search),{scenario,invalid:false});
 const invalidRuns=[null,{}, {...scenario.fuelRun,initialCurrentA:-.01},{...scenario.fuelRun,initialCurrentA:.21},
  {...scenario.fuelRun,events:[{timeS:3,currentA:0}]}, {...scenario.fuelRun,events:[{timeS:.5,currentA:.21}]},
  {...scenario.fuelRun,events:[{timeS:1,currentA:0},{timeS:.5,currentA:.03}]},
  {...scenario.fuelRun,events:[{timeS:1,currentA:0},{timeS:1,currentA:.03}]},
  {...scenario.fuelRun,events:[{timeS:1,currentA:0,resume:{}}]},
  {...scenario.fuelRun,events:Array.from({length:129},(_,i)=>({timeS:i/100,currentA:0}))},
  {...scenario.fuelRun,mode:'obsolete'},{...scenario.fuelRun,timeS:3},{...scenario.fuelRun,timeS:-1}];
 for(const fuelRun of invalidRuns)assert.throws(()=>scenarioLink('https://example.org/',{...scenario,fuelRun}));
 assert.throws(()=>scenarioLink('https://example.org/',{...scenario,level:'3'}));
 assert.throws(()=>scenarioLink('https://example.org/',{...scenario,controls:{...scenario.controls,'marathon-apparatus':'source'}}));
 assert.equal(readScenario(new URL(url.replace('v=3','v=2')).search).invalid,true);
 const old={version:2,level:'2',controls:scenario.controls};
 assert.deepEqual(readScenario(new URL(scenarioLink('https://example.org/',old)).search),{scenario:old,invalid:false});
});
