import test from 'node:test';
import assert from 'node:assert/strict';
import {requestSimulation} from '../../src/studies/marathon/worker/worker-client.js';

test('a synchronous worker-message failure rejects and releases the allocated worker',async()=>{
 let terminated=0;
 const controller=new AbortController();
 const worker={onmessage:null,onerror:null,postMessage:()=>{throw new DOMException('Message cannot be cloned','DataCloneError');},terminate:()=>terminated++};
 await assert.rejects(requestSimulation({},controller.signal,()=>worker as unknown as Worker),{name:'DataCloneError'});
 assert.equal(terminated,1,'Failed submission must not retain its allocated worker');
 controller.abort();assert.equal(terminated,1,'Failed submission must remove its abort listener');
});
