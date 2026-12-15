import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,readFile,writeFile,mkdir,rm,readdir,symlink,realpath} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {resolve} from 'node:path';
import {productionSource,productionFunctions,productionEvent,productionScopeTail} from '../helpers/production-code.js';
import {createHash} from 'node:crypto';
import {build} from 'vite';
import {workerIdentityPlugin} from '../../scripts/worker-identity-plugin.mjs';
import {geometryModes,transportModes} from '../../src/studies/marathon/view/laboratory.js';
import {requestSimulationWithIdentity} from '../../src/studies/marathon/worker/worker-client.ts';
import {serializeRun} from '../../src/platform/provenance/producing-code.ts';
import * as THREE from 'three';

test('real Vite worker graph binds emitted result identity to transitive source and locked dependencies',async()=>{
 const root=await realpath(await mkdtemp(resolve(tmpdir(),'worker-identity-')));
 try{
  await mkdir(resolve(root,'src/studies/marathon/worker'),{recursive:true});await mkdir(resolve(root,'scripts'));
  for(const [file,text]of Object.entries({
   'package.json':'{"type":"module"}', 'package-lock.json':'{"lockfileVersion":3}',
   'vite.config.mjs':'// fixture build config', 'scripts/worker-identity-plugin.mjs':'// fixture build plugin',
   'index.html':'<script type="module" src="/src/studies/marathon/entry.js"></script>',
   'src/studies/marathon/entry.js':`new Worker(new URL('./worker/worker.js',import.meta.url),{type:'module'});`,
   'src/studies/marathon/worker/worker-identity.ts':'export const workerProducingCode=null;',
   'src/solver.js':'export const solve=()=>41;',
   'src/reference.js':'export const project=value=>value;',
   'src/studies/marathon/worker/worker.js':`import {solve} from '../../../solver.js';import {workerProducingCode} from './worker-identity.ts';self.onmessage=()=>self.postMessage({result:solve(),producingCode:workerProducingCode});`,
  }))await writeFile(resolve(root,file),text);
  const alias=resolve(root,'project-alias');
  await symlink(root,alias,'dir');
  const run=async()=>{
   await build({root,configFile:false,logLevel:'silent',worker:{format:'es',plugins:()=>[workerIdentityPlugin(alias,['src/reference.js'])]},build:{outDir:'out',emptyOutDir:true}});
   const worker=(await readdir(resolve(root,'out/assets'))).find(file=>file.startsWith('worker-'))!;
   const emitted=await readFile(resolve(root,'out/assets',worker),'utf8');
   let reply:any;const self={onmessage:null as any,postMessage:(value:unknown)=>{reply=value;}};
   // Execute the emitted worker handler, not a source-text expectation or mocked identity.
   new Function('self',emitted)(self);self.onmessage({data:{}});
   assert.equal(reply.result,41);return reply.producingCode;
  };
  const first=await run();assert.equal(first.schemaVersion,1);
  assert.equal(first.sourceFiles['src/solver.js'],createHash('sha256').update(await readFile(resolve(root,'src/solver.js'))).digest('hex'));
  assert.ok(first.sourceFiles['src/studies/marathon/worker/worker.js']);assert.ok(first.sourceFiles['package-lock.json']);
  assert.equal(first.sourceFiles['src/reference.js'],createHash('sha256').update(await readFile(resolve(root,'src/reference.js'))).digest('hex'));
  assert.equal(first.sourceHash,createHash('sha256').update(JSON.stringify(first.sourceFiles)).digest('hex'));
  assert.deepEqual(await run(),first);
  await writeFile(resolve(root,'src/solver.js'),'export const solve=()=>41; // changed producing solver');
  const second=await run();assert.notEqual(second.sourceHash,first.sourceHash);
  await writeFile(resolve(root,'package-lock.json'),'{"lockfileVersion":3,"packages":{}}');
  const third=await run();assert.notEqual(third.sourceHash,second.sourceHash);
  await writeFile(resolve(root,'src/reference.js'),'export const project=value=>value; // changed projection');
  assert.notEqual((await run()).sourceHash,third.sourceHash);
 }finally{await rm(root,{recursive:true,force:true});}
});

test('accepted worker identity survives export while legacy artifacts stay unidentified',async()=>{
 const identity={schemaVersion:1,algorithm:'sha256',sourceHash:'a'.repeat(64),sourceFiles:{'src/solver.ts':'b'.repeat(64)}};
 const worker={onmessage:null as any,onerror:null as any,postMessage(){},terminate(){}};
 const pending=requestSimulationWithIdentity({id:4,kind:'orbit'},undefined,()=>worker);
 worker.onmessage({data:{id:4,kind:'orbit',result:{answer:42},producingCode:identity}});
 const accepted=await pending;identity.sourceHash='c'.repeat(64);
 const output=JSON.parse(serializeRun({kind:'rotating',settings:{seed:4},...accepted}));
 assert.equal(output.producingCode.sourceHash,'a'.repeat(64));assert.equal(output.modelVersion,10);assert.deepEqual(output.result,{answer:42});
 assert.equal(JSON.parse(serializeRun({modelVersion:10,result:{answer:1}})).producingCode,null);
 const legacy=requestSimulationWithIdentity({id:5},undefined,()=>worker);worker.onmessage({data:{result:17}});
 assert.equal((await legacy).producingCode,null);
});
