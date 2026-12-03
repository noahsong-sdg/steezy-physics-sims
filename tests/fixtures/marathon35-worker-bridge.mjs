// Node transport adaptation only. Imports the actual browser-worker handler.
import {parentPort} from 'node:worker_threads';
import {tsImport} from 'tsx/esm/api';
// Browser workers expose the global scope through self, including native builtins.
globalThis.self=globalThis;
globalThis.postMessage=data=>parentPort.postMessage(data);
await tsImport('../../src/apps/marathon/worker/worker.ts',import.meta.url);
parentPort.on('message',data=>self.onmessage({data}));
