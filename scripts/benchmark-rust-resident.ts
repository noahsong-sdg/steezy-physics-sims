import {readFileSync,writeFileSync,mkdirSync,readdirSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {DEFAULT_DOUBLEWELL,simulateDoublewell} from '../src/doublewell-dynamics.js';
import {loadRustParticles} from './load-rust-particles.js';
const [output,backend,name]=process.argv.slice(2),script=fileURLToPath(import.meta.url);
const cases={collisionless2048:{particlesPerSpecies:2048,collisions:false,duration:2e-4},contactClosed128:{particlesPerSpecies:128,boundary:'closed' as const,sourceRadius:.19,ionTemperatureEV:500,collisions:false},contactOpen128:{particlesPerSpecies:128,sourceRadius:.19,ionTemperatureEV:500,collisions:false},fixed128:{particlesPerSpecies:128},fixed512:{particlesPerSpecies:512},fixed2048:{particlesPerSpecies:2048},adaptive512:{particlesPerSpecies:512,collisionMethod:'adaptive' as const},closed512:{particlesPerSpecies:512,boundary:'closed' as const},collisionless512:{particlesPerSpecies:512,collisions:false}};
function compare(a:unknown,b:unknown,path='root'){
 if(typeof a==='number'&&typeof b==='number'){const absolute=/^root\.particles\.\d+\.[345]$/.test(path)?1e-8:1e-12;assert.ok(Number.isFinite(a)&&Number.isFinite(b)&&Math.abs(a-b)<=1e-10*Math.max(Math.abs(a),Math.abs(b))+absolute,`${path}: ${a} vs ${b}`);return;}
 if(Array.isArray(a)&&Array.isArray(b)){assert.equal(a.length,b.length,path);a.forEach((v,i)=>compare(v,b[i],path+'.'+i));return;}
 if(a&&b&&typeof a==='object'&&typeof b==='object'){assert.deepEqual(Object.keys(a),Object.keys(b),path);for(const k of Object.keys(a))compare((a as Record<string,unknown>)[k],(b as Record<string,unknown>)[k],path+'.'+k);return;}
 assert.deepEqual(a,b,path);
}
if(backend){
 const start=performance.now(),kernel=backend==='typescript'?undefined:await loadRustParticles(backend==='resident'),initialized=performance.now();
 try{
  const config={...DEFAULT_DOUBLEWELL,duration:2e-5,...cases[name as keyof typeof cases]};
  let particles:number[][]=[];
  const {collisionBackend:_,...result}=simulateDoublewell(config,'interactive',kernel,(time,ions)=>{
   if(time===config.duration)particles=ions.map(p=>[...p.position,...p.velocity,Number(p.active)]);
  });
  assert.equal(particles.length,2*config.particlesPerSpecies);assert.ok(particles.every(row=>row.every(Number.isFinite)));
  const data={result,particles};
  const finished=performance.now();
  writeFileSync(output,JSON.stringify({elapsedMS:finished-initialized,initializationMS:initialized-start,totalMS:finished-start,peakRSSBytes:process.resourceUsage().maxRSS*1024,statistics:kernel?.resident?.statistics,provenance:kernel?.provenance,data})+'\n',{flag:'wx'});
 }finally{kernel?.dispose();}
}else{
 if(!output)throw new Error('Supply a fresh benchmark directory.');mkdirSync(output);
 const paths=[...readdirSync('src').filter(p=>p.endsWith('.ts')).map(p=>'src/'+p),'scripts/benchmark-rust-resident.ts','scripts/load-rust-particles.ts',...['src/lib.rs','src/resident.rs','src/cell.rs','src/partition.rs','src/moments.rs','src/random.rs','src/regime.rs','src/contact.rs','src/contact_poly.rs','Cargo.toml','Cargo.lock','rust-toolchain.toml'].map(p=>'scientific/rust-particles/'+p)];
 const report={status:'running',qualified:false,node:process.version,platform:process.platform,arch:process.arch,tolerances:{relative:1e-10,absolute:1e-12,particleVelocityAbsoluteMS:1e-8},undefinedMetrics:'JSON null retains reference NaN collision metrics in collisionless cases.',sourceSHA256:Object.fromEntries(paths.map(p=>[p,createHash('sha256').update(readFileSync(p)).digest('hex')])),cases:[] as unknown[]};
 const save=()=>writeFileSync(resolve(output,'benchmark.json'),JSON.stringify(report,null,2)+'\n');save();
 try{
  for(const p of paths){const dest=resolve(output,'source',p);mkdirSync(resolve(dest,'..'),{recursive:true});writeFileSync(dest,readFileSync(p));}
  for(const c of Object.keys(cases)){
   const samples:Record<string,{elapsedMS:number;totalMS:number;peakRSSBytes:number;data:unknown}[]>={typescript:[],copying:[],resident:[]};
   for(let trial=0;trial<3;trial++){
    const order=['typescript','copying','resident'];
    for(const b of [...order.slice(trial),...order.slice(0,trial)]){
     const path=resolve(output,`${c}-${trial}-${b}.json`),run=spawnSync(process.execPath,['--import','tsx',script,path,b,c],{encoding:'utf8',timeout:120000});
     writeFileSync(path+'.log',run.stdout+run.stderr);assert.equal(run.status,0,run.stderr);samples[b].push(JSON.parse(readFileSync(path,'utf8')));
    }
    for(const b of ['copying','resident'])compare(samples[b][trial].data,samples.typescript[trial].data,c);
   }
   const median=(x:number[])=>x.sort((a,b)=>a-b)[1];
   const medians=Object.fromEntries(Object.entries(samples).map(([b,values])=>[b,{elapsedMS:median(values.map(v=>v.elapsedMS)),totalMS:median(values.map(v=>v.totalMS)),peakRSSBytes:median(values.map(v=>v.peakRSSBytes))}]));
   report.cases.push({name:c,trials:3,allResultsMatch:true,medians,speedup:medians.typescript.elapsedMS/medians.resident.elapsedMS});save();
  }
  report.status='complete';
 }catch(error){report.status='failed';Object.assign(report,{error:String(error)});throw error;}finally{save();}
}
