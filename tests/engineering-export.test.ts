import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,readFileSync,writeFileSync,rmSync,existsSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {DEFAULT_FUSION_BEAM} from '../src/apps/marathon/beam/fusion-reactor.js';
import {DEFAULT_COUPLED_TARGET} from '../src/apps/marathon/beam/coupled-target.js';

test('engineering export preserves defaults and admits explicit independent resolution',t=>{
 const dir=mkdtempSync(join(tmpdir(),'engineering-export-'));t.after(()=>rmSync(dir,{recursive:true,force:true}));
 const frozen={beam:{...DEFAULT_FUSION_BEAM,stoppingModel:'geant4-bragg',targetColumnM2:1e21,materialColumnM2:1e21,exposureS:.01},target:{...DEFAULT_COUPLED_TARGET,cooldownS:0}};
 const input=join(dir,'input.json'),resolution=join(dir,'resolution.json');writeFileSync(input,JSON.stringify(frozen));
 function run(name:string,args:string[],success=true){
  const output=join(dir,name+'.json');
  const result=spawnSync(process.execPath,['--import','tsx','scripts/export-engineering-run.ts',input,output,...args],{encoding:'utf8'});
  if(!success){assert.notEqual(result.status,0);assert.equal(existsSync(output),false);return null;}
  assert.equal(result.status,0,result.stderr);return JSON.parse(readFileSync(output,'utf8'));
 }
 const baseline=run('baseline',[]);assert.equal(baseline.config.backingCells,32);assert.equal(baseline.config.samples,160);
 assert.equal(baseline.resolutionSHA256,undefined);
 // The optional resolution argument follows the unchanged case argument.
 const scenario=join(dir,'case.json');writeFileSync(scenario,'{}');
 writeFileSync(resolution,JSON.stringify({depthCells:16,backingCells:64,samples:320}));
 const refined=run('refined',[scenario,resolution]);
 assert.equal(refined.config.depthCells,16);assert.equal(refined.config.backingCells,64);assert.equal(refined.config.samples,320);
 assert.equal(refined.history[0].cellDepositedPowerW.length,80);
 assert.equal(refined.resolutionSHA256,createHash('sha256').update(readFileSync(resolution)).digest('hex'));
 // Numeric resolution bounds are exercised directly in coupled-target.test.ts.
 for(const value of [{filmConductivityWMK:9},null,[]]){
  writeFileSync(resolution,JSON.stringify(value));run('invalid',[scenario,resolution],false);
 }
 // A completed pre-option export retains its actual mesh and samples.
 writeFileSync(input,JSON.stringify(baseline));
 const retained=run('retained',[]);assert.deepEqual(retained.history,baseline.history);assert.deepEqual(retained.config,baseline.config);
 writeFileSync(resolution,'{"samples":320}');run('retained-change',[scenario,resolution],false);
 const stale=structuredClone(baseline);delete stale.history[0].cellDepositedPowerW;
 writeFileSync(input,JSON.stringify(stale));run('stale',[],false);
});
