import {chromium} from '@playwright/test';
import {spawnSync} from 'node:child_process';
import {readFileSync,writeFileSync,mkdirSync,readdirSync} from 'node:fs';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {DEFAULT_DOUBLEWELL} from '../src/doublewell-dynamics.js';
const [directory,baseURL='http://127.0.0.1:4173',baselineWorker,trialCount='3']=process.argv.slice(2);
const trials=Number(trialCount);
if(!Number.isInteger(trials)||trials<3||trials>15||trials%2!==1)throw new Error('Use an odd trial count from 3 to 15.');
if(!directory)throw new Error('Supply a fresh output directory, an optional preview URL, an optional baseline worker URL, and an optional odd trial count.');mkdirSync(directory);
const worker='/assets/'+readdirSync('release/assets').find(p=>/^worker-.*\.js$/.test(p));
const backends=baselineWorker?['typescript-reference','rust-resident','rust-before']:['typescript-reference','rust-resident'];
const cases={collisionless2048:{particlesPerSpecies:2048,collisions:false,duration:2e-4},contactClosed128:{particlesPerSpecies:128,boundary:'closed' as const,sourceRadius:.19,ionTemperatureEV:500,collisions:false},contactOpen128:{particlesPerSpecies:128,sourceRadius:.19,ionTemperatureEV:500,collisions:false},default128:{particlesPerSpecies:128,duration:DEFAULT_DOUBLEWELL.duration},fixed128:{particlesPerSpecies:128},fixed512:{particlesPerSpecies:512},fixed2048:{particlesPerSpecies:2048},adaptive512:{particlesPerSpecies:512,collisionMethod:'adaptive' as const},closed512:{particlesPerSpecies:512,boundary:'closed' as const},collisionless512:{particlesPerSpecies:512,collisions:false}};
function compare(a:unknown,b:unknown,path='root'){
 if(typeof a==='number'&&typeof b==='number'){
  if(!Number.isFinite(a)||!Number.isFinite(b)){assert.ok(Object.is(a,b),path);return;}
  assert.ok(Math.abs(a-b)<=1e-10*Math.max(Math.abs(a),Math.abs(b))+1e-12,`${path}: ${a} vs ${b}`);return;
 }
 if(Array.isArray(a)&&Array.isArray(b)){assert.equal(a.length,b.length,path);a.forEach((v,i)=>compare(v,b[i],path+'.'+i));return;}
 if(a&&b&&typeof a==='object'&&typeof b==='object'){assert.deepEqual(Object.keys(a),Object.keys(b),path);for(const k of Object.keys(a))compare((a as Record<string,unknown>)[k],(b as Record<string,unknown>)[k],path+'.'+k);return;}
 assert.deepEqual(a,b,path);
}
function familyRSS(pid:number){
 const run=spawnSync('ps',['-axo','pid=,ppid=,rss='],{encoding:'utf8'});assert.equal(run.status,0);
 const rows=run.stdout.trim().split('\n').map(s=>s.trim().split(/\s+/).map(Number)),family=new Set([pid]);
 for(let pass=0;pass<rows.length;pass++){let changed=false;for(const [id,parent] of rows)if(family.has(parent)&&!family.has(id)){family.add(id);changed=true;}if(!changed)break;}
 return rows.reduce((s,[id,_parent,rss])=>s+(family.has(id)?rss*1024:0),0);
}
type Sample={roundTripMS:number;peakBrowserFamilyRSSBytes:number;execution:{backend:string;initializationMS:number;simulationMS:number;wasmMemoryBytes:number};result:Record<string,unknown>;producingCode:unknown};
const report={status:'running',baselineWorker:baselineWorker??null,baselineWorkerSHA256:baselineWorker?createHash('sha256').update(readFileSync('release'+baselineWorker)).digest('hex'):null,node:process.version,platform:process.platform,browser:'',worker,workerSHA256:createHash('sha256').update(readFileSync('release'+worker)).digest('hex'),memoryMethod:'Sum of browser-family process RSS, sampled every 50 ms during a fresh worker request. Shared pages can be counted more than once. WASM linear bytes are reported separately.',cases:[] as unknown[]};
const save=()=>writeFileSync(directory+'/benchmark.json',JSON.stringify(report,null,2)+'\n');save();
try{
 for(const [name,settings] of Object.entries(cases)){
  const samples:Record<string,Sample[]>=Object.fromEntries(backends.map(b=>[b,[]]));
  for(let trial=0;trial<trials;trial++)for(const backend of [...backends.slice(trial%backends.length),...backends.slice(0,trial%backends.length)]){
   const server=await chromium.launchServer({headless:true}),browser=await chromium.connect(server.wsEndpoint());
   try{
    report.browser=browser.version();const context=await browser.newContext(),page=await context.newPage();
    await page.route('**/particle-check.html',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><title>Particle check</title>'}));
    await page.goto(baseURL+'/particle-check.html');const pid=server.process().pid!;let peak=familyRSS(pid);
    const timer=setInterval(()=>{peak=Math.max(peak,familyRSS(pid));},50);
    let reply;
    try{reply=await page.evaluate(async({worker,config,backend})=>{
     const start=performance.now(),instance=new Worker(worker,{type:'module'});
     try{return await new Promise<Record<string,unknown>>((resolve,reject)=>{
      const timeout=setTimeout(()=>reject(new Error('Worker timeout.')),30000);
      instance.onerror=()=>{clearTimeout(timeout);reject(new Error('Worker failed.'));};
      instance.onmessage=event=>{clearTimeout(timeout);resolve({...event.data,roundTripMS:performance.now()-start});};
      instance.postMessage({id:1,kind:'doublewell-dynamics',config,backend});
     });}finally{instance.terminate();}
    },{worker:backend==='rust-before'?baselineWorker!:worker,config:{...DEFAULT_DOUBLEWELL,duration:2e-5,...settings},backend:backend==='rust-before'?'rust-resident':backend});
    }finally{clearInterval(timer);peak=Math.max(peak,familyRSS(pid));}
    assert.equal(reply.error,undefined,String(reply.error));const sample={...reply,peakBrowserFamilyRSSBytes:peak} as Sample;
    samples[backend].push(sample);writeFileSync(`${directory}/${name}-${trial}-${backend}.json`,JSON.stringify(sample)+'\n',{flag:'wx'});
   }finally{await browser.close();await server.close();}
   if(samples['typescript-reference'].length===trial+1&&samples['rust-resident'].length===trial+1){
    const {collisionBackend:_,...native}=samples['rust-resident'][trial].result;compare(native,samples['typescript-reference'][trial].result,name);
    compare(samples['rust-resident'][trial].producingCode,samples['typescript-reference'][trial].producingCode);
   }
  }
  if(baselineWorker)for(let trial=0;trial<trials;trial++){const {collisionBackend:_,...before}=samples['rust-before'][trial].result,{collisionBackend:__,...after}=samples['rust-resident'][trial].result;compare(before,after,name+'.before-after');}
  const median=(x:number[])=>x.sort((a,b)=>a-b)[Math.floor(trials/2)];
  const medians=Object.fromEntries(Object.entries(samples).map(([backend,values])=>[backend,{roundTripMS:median(values.map(v=>v.roundTripMS)),initializationMS:median(values.map(v=>v.execution.initializationMS)),simulationMS:median(values.map(v=>v.execution.simulationMS)),peakBrowserFamilyRSSBytes:median(values.map(v=>v.peakBrowserFamilyRSSBytes)),wasmMemoryBytes:median(values.map(v=>v.execution.wasmMemoryBytes))}]));
  report.cases.push({name,trials,allResultsMatch:true,medians,speedup:medians['typescript-reference'].roundTripMS/medians['rust-resident'].roundTripMS,...(baselineWorker?{incrementalSpeedup:medians['rust-before'].roundTripMS/medians['rust-resident'].roundTripMS}:{})});save();
 }
 report.status='complete';
}catch(error){report.status='failed';Object.assign(report,{error:String(error)});throw error;}finally{save();}
