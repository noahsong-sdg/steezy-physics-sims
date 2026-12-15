import {existsSync} from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {qualificationChoice,thermalPracticeResult,MATERIAL_REFINEMENT} from '../../src/studies/antares/antares-material-workshop.js';
import {vacancyCellReading} from '../../src/studies/antares/antares-vacancies-ui.js';
import {readVacancies} from '../../src/studies/antares/antares-vacancies.js';

test('qualification uses specimen and temperature rather than largest conductivity or local MD screens',()=>{
 assert.ok(qualificationChoice(900,'coupon','conditions'));assert.ok(qualificationChoice(1200,'none','outside'));
 for(const [temperature,record,reason] of [[900,'md','screens'],[900,'room','largest'],[1200,'coupon','conditions'],[NaN,'none','outside']] as const)assert.equal(qualificationChoice(temperature,record,reason),false);
});
test('altered thermal case reverses selection when a mandatory containment requirement fails',()=>{
 const first=thermalPracticeResult(0),second=thermalPracticeResult(1);
 assert.equal(first.choice,'b');assert.equal(first.reason,'margin');assert.ok(Math.abs(first.a.margin-83.3333333)<1e-5);
 assert.equal(second.choice,'a');assert.equal(second.reason,'containment');assert.ok(second.b.margin>second.a.margin);assert.ok(second.b.work>second.a.work);assert.equal(second.b.pass,false);
 assert.throws(()=>thermalPracticeResult(2),RangeError);
});
test('static vacancy dimensions and matched volume ratios come from each recorded configuration',()=>{
 const data=readVacancies(JSON.parse(readFileSync(new URL('../../web-assets/data/antares-sic-vacancies.json',import.meta.url),'utf8')));
 for(const r of data.structures)for(const state of ['perfect','initial','relaxed'] as const){
  const s=r[state],text=vacancyCellReading(s,r.perfect),volume=(b:number[][])=>b.reduce((v,p)=>v*(p[1]-p[0]),1);
  for(const b of s.boundsA)assert.ok(text.includes((b[1]-b[0]).toFixed(6)));
  assert.ok(text.includes((volume(s.boundsA)/volume(r.perfect.boundsA)).toFixed(9)));
 }
});

test('refinement exercise uses two recorded equal-duration trajectories with the same prepared state',()=>{
 const read=(name:string)=>JSON.parse(readFileSync(antaresRecordPath(`${name}`),'utf8')).summary;
 const a=read('antares-sic-prepared-0075.json'),b=read('antares-sic-prepared-00375.json');
 assert.equal(a.initial_state_sha256,b.initial_state_sha256);assert.equal(a.production_steps*a.timestep_fs,b.production_steps*b.timestep_fs);
 assert.equal(MATERIAL_REFINEMENT.coarseK,a.mean_temperature_K);assert.equal(MATERIAL_REFINEMENT.fineK,b.mean_temperature_K);
 assert.ok(Math.abs(a.mean_temperature_K-b.mean_temperature_K)<MATERIAL_REFINEMENT.toleranceK);
});

function antaresRecordPath(name:string){const shipped=new URL(`../../web-assets/data/${name}`,import.meta.url);return existsSync(shipped)?shipped:new URL(`../fixtures/antares/${name}`,import.meta.url);}
