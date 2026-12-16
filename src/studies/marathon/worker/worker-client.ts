import {producingCode,type ProducingCodeIdentity} from '../../../platform/provenance/producing-code.js';
import type {SimulationRequest, SimulationResult} from './worker-types.js';
type SimulationWorker=Pick<Worker,'onmessage'|'onerror'|'postMessage'|'terminate'>;
type WorkerFactory=()=>SimulationWorker;
const createSimulationWorker:WorkerFactory=()=>new Worker(new URL('./worker.ts',import.meta.url),{type:'module'});

let warmWorker:SimulationWorker|null=null;
let warmBusy=false;

function acquireWorker(createWorker:WorkerFactory):{worker:SimulationWorker;pooled:boolean}{
 if(createWorker!==createSimulationWorker)return {worker:createWorker(),pooled:false};
 if(warmWorker&&!warmBusy){
  warmBusy=true;
  return {worker:warmWorker,pooled:true};
 }
 const worker=createSimulationWorker();
 if(!warmWorker){
  warmWorker=worker;
  warmBusy=true;
 }
 return {worker,pooled:true};
}

function releaseWorker(worker:SimulationWorker,pooled:boolean,reusable:boolean){
 worker.onmessage=null;
 worker.onerror=null;
 if(!pooled||!reusable){
  worker.terminate();
  if(worker===warmWorker){warmWorker=null;warmBusy=false;}
  return;
 }
 if(worker===warmWorker){
  warmBusy=false;
  return;
 }
 if(!warmWorker){
  warmWorker=worker;
  warmBusy=false;
  return;
 }
 worker.terminate();
}

export function disposeSimulationWorker(){
 if(!warmWorker)return;
 const worker=warmWorker;
 warmWorker=null;warmBusy=false;
 worker.onmessage=null;worker.onerror=null;worker.terminate();
}

if(typeof globalThis.addEventListener==='function'){
 globalThis.addEventListener('pagehide',event=>{
  if(!event.persisted)disposeSimulationWorker();
 });
}

/** Existing solver consumers keep their result-only contract. */
export function requestSimulation<R extends SimulationRequest>(request:R,signal?:AbortSignal,createWorker?:WorkerFactory):Promise<SimulationResult<R>>;
export function requestSimulation(request:Record<string,unknown>,signal?:AbortSignal,createWorker?:WorkerFactory):Promise<unknown>;
export function requestSimulation(request:Record<string,unknown>,signal?:AbortSignal,
 createWorker:WorkerFactory=createSimulationWorker):Promise<unknown>{
 return requestSimulationWithIdentity(request,signal,createWorker).then(reply=>reply.result);
}

/** One cancellable computation. Keeps the default browser worker warm across completed solves,
 * and terminates immediately on abort, error, or protocol failure so obsolete UI requests settle cleanly. */
export function requestSimulationWithIdentity<R extends SimulationRequest>(request:R,signal?:AbortSignal,createWorker?:WorkerFactory):Promise<{result:SimulationResult<R>;producingCode:ProducingCodeIdentity|null}>;
export function requestSimulationWithIdentity(request:Record<string,unknown>,signal?:AbortSignal,createWorker?:WorkerFactory):Promise<{result:unknown;producingCode:ProducingCodeIdentity|null}>;
export function requestSimulationWithIdentity(request:Record<string,unknown>,signal?:AbortSignal,
 createWorker:WorkerFactory=createSimulationWorker):Promise<{result:unknown;producingCode:ProducingCodeIdentity|null}>{
 return new Promise((resolve,reject)=>{
  if(signal?.aborted){reject(new DOMException('Superseded','AbortError'));return;}
  const {worker,pooled}=acquireWorker(createWorker);
  let settled=false;
  const finish=(reusable:boolean)=>{
   if(settled)return false;
   settled=true;
   signal?.removeEventListener('abort',abort);
   releaseWorker(worker,pooled,reusable);
   return true;
  };
  const abort=()=>{if(finish(false))reject(new DOMException('Superseded','AbortError'));};
  signal?.addEventListener('abort',abort,{once:true});
  worker.onmessage=({data:payload}:{data:unknown})=>{
   const versioned=['coupled-target','fuel-centrifuge','fuel-operating-map','fuel-spatial-experiment'].includes(String(request.kind));
   const unsupported=versioned?`Unsupported ${String(request.kind)} worker response.`:'Unsupported worker response.';
   if(!payload||typeof payload!=='object'||!('result' in payload||'error' in payload)){
    if(finish(false))reject(new Error(unsupported));return;
   }
   const data=payload as Record<string,unknown>;
   if(data.result===undefined&&data.error===undefined){
    if(finish(false))reject(new Error(unsupported));return;
   }
   if(versioned&&(data?.id!==request.id||data?.kind!==request.kind||data?.schemaVersion!==1)){
    if(finish(false))reject(new Error(`Unsupported ${String(request.kind)} worker response.`));return;
   }
   if(data.error!==undefined){
    const message=typeof data.error==='string'?data.error:null;
    if(finish(message!==null))reject(new Error(message??'Physics worker failed.'));return;
   }
   if(finish(true))resolve({result:data.result,producingCode:producingCode(data.producingCode)});
  };
  worker.onerror=()=>{if(finish(false))reject(new Error('Physics worker failed.'));};
  try{worker.postMessage(request);}catch(error){if(finish(false))reject(error instanceof Error?error:new Error(String(error)));}
 });
}
