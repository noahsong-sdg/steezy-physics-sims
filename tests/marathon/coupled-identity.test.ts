import test from 'node:test';
import assert from 'node:assert/strict';
import {producingCode,serializeRun} from '../../src/platform/provenance/producing-code.js';

const identity=():{schemaVersion:number;algorithm:string;sourceHash:string;sourceFiles:Record<string,string>}=>({schemaVersion:1,algorithm:'sha256',sourceHash:'a'.repeat(64),sourceFiles:{'src/studies/marathon/worker/worker.ts':'f'.repeat(64)}});
test('missing, pre-migration and empty-source target provenance remains unknown',()=>{
 for(const value of [undefined,{schemaVersion:1,sourceHash:'old'},{...identity(),sourceFiles:{}}]){
  assert.equal(producingCode(value),null);assert.equal(JSON.parse(serializeRun({producingCode:value})).producingCode,null);
 }
});
test('accepted producer metadata has independent deep ownership',()=>{
 const original=identity(),accepted=producingCode(original)!;assert.deepEqual(accepted,original);
 original.sourceFiles['src/studies/marathon/worker/worker.ts']='b'.repeat(64);assert.equal(accepted.sourceFiles['src/studies/marathon/worker/worker.ts'],'f'.repeat(64));
 accepted.sourceFiles['another.ts']='c'.repeat(64);assert.equal(original.sourceFiles['another.ts'],undefined);
});
