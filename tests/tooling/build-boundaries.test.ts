import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,writeFileSync,readFileSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {pathToFileURL} from 'node:url';
import {spawnSync,execFileSync} from 'node:child_process';
import {scenarioValidatorSources,checkScenarioValidator} from '../../scripts/generate-scenario-validator.mjs';
import {releaseSource,assertReleaseSource} from '../../scripts/release-source.mjs';
import {acquireRelease,pageDirectory} from '../../scripts/output-ownership.mjs';

test('validator freshness rejects stale bytes without repairing them',async t=>{
 const root=mkdtempSync(join(tmpdir(),'validator-'));t.after(()=>rmSync(root,{recursive:true,force:true}));
 const {source,declaration}=await scenarioValidatorSources();
 writeFileSync(join(root,'scenario-validator.js'),source);writeFileSync(join(root,'scenario-validator.d.ts'),declaration);
 const url=pathToFileURL(root+'/');await checkScenarioValidator(url);
 writeFileSync(join(root,'scenario-validator.js'),'old edition');await assert.rejects(checkScenarioValidator(url),/Stale/);
 assert.equal(readFileSync(join(root,'scenario-validator.js'),'utf8'),'old edition');
});

test('official source admission rejects dirty and mismatched build receipts',t=>{
 const root=mkdtempSync(join(tmpdir(),'source-seal-'));t.after(()=>rmSync(root,{recursive:true,force:true}));
 const git=(...args:string[])=>execFileSync('git',['-c','core.fsmonitor=false',...args],{cwd:root,stdio:'pipe'});
 git('init');git('config','user.email','fixture@example.org');git('config','user.name','fixture');
 writeFileSync(join(root,'model.ts'),'export const x=1;');git('add','.');git('commit','-m','fixture');
 const receipt=releaseSource(root);assertReleaseSource(receipt,receipt.sourceRevision,root);
 writeFileSync(join(root,'model.ts'),'export const x=2;');assert.throws(()=>assertReleaseSource(receipt,receipt.sourceRevision,root),/clean/);
 git('add','.');git('commit','-m','changed');const current=releaseSource(root);
 assert.throws(()=>assertReleaseSource(receipt,current.sourceRevision,root),/matching/);
 assertReleaseSource(current,current.sourceRevision,root);
});

test('page owners are distinct and a second release owner cannot clean the first',t=>{
 const a=pageDirectory('test'),b=pageDirectory('test');t.after(()=>{rmSync(a,{recursive:true,force:true});rmSync(b,{recursive:true,force:true});});
 assert.notEqual(a,b);writeFileSync(join(a,'sentinel'),'retained');rmSync(b,{recursive:true,force:true});assert.equal(readFileSync(join(a,'sentinel'),'utf8'),'retained');
 const release=acquireRelease();try{assert.throws(()=>acquireRelease(),/in use/);}finally{release();}
});

test('qualification navigation rejects stale local links and resolves current links',()=>{
 const links=(text:string)=>[...text.matchAll(/\]\(([^)#]+)(?:#[^)]*)?\)/g)].map(m=>m[1]!).filter(link=>!link.includes('://'));
 const resolveLinks=(text:string)=>links(text).map(link=>readFileSync(join('docs',link)));
 assert.doesNotThrow(()=>resolveLinks(readFileSync('docs/LIVE-MODEL-QUALIFICATION.md','utf8')));
 assert.throws(()=>resolveLinks('[old protocol](reviews/live-benchmark-protocol.md)'),/ENOENT/);
});

test('kernel workflow selects the consumed reference-only change on push and PR',()=>{
 const workflow=readFileSync('.github/workflows/kernels.yml','utf8');
 const filters=[...workflow.matchAll(/paths: \[([^\]]+)\]/g)].map(m=>m[1]!.split(',').map(s=>s.trim()));
 assert.equal(filters.length,2);
 for(const filter of filters){const matches=(path:string)=>filter.some(glob=>new RegExp('^'+glob.replaceAll('.','\\.').replaceAll('**','§').replaceAll('*','[^/]*').replaceAll('§','.*')+'$').test(path));assert.ok(matches('web-assets/marathon-reference/salamander-beam-target.json'));assert.equal(matches('docs/unrelated.md'),false);}
});

test('official seal, retain and verify reject a held release lock before reading output',()=>{
 const unlock=acquireRelease();
 try{
  for(const action of ['seal','retain','verify']){
   const run=spawnSync(process.execPath,['--import','tsx','scripts/release-manifest.ts',action,'missing-output','missing-previous'],{encoding:'utf8'});
   assert.notEqual(run.status,0);assert.match(run.stderr,/Release output is in use/);assert.doesNotMatch(run.stderr,/ENOENT/);
  }
 }finally{unlock();}
});
