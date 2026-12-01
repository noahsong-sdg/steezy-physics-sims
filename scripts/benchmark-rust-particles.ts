import {readFileSync,writeFileSync,mkdirSync,readdirSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {DEFAULT_DOUBLEWELL,simulateDoublewell} from '../src/doublewell-dynamics.js';
import {collideCoulombCell,type CoulombIon} from '../src/coulomb.js';
import {loadRustParticles} from './load-rust-particles.js';
const script=fileURLToPath(import.meta.url),hash=(s:Uint8Array)=>createHash('sha256').update(s).digest('hex');
const [output,backend,name]=process.argv.slice(2);
function compare(a:unknown,b:unknown,path='root'){
 if(typeof a==='number'&&typeof b==='number'){assert.ok(Number.isFinite(a)&&Number.isFinite(b)&&Math.abs(a-b)<=1e-10*Math.max(Math.abs(a),Math.abs(b))+1e-12,`${path}: ${a} vs ${b}`);return;}
 if(Array.isArray(a)&&Array.isArray(b)){assert.equal(a.length,b.length,path);a.forEach((v,i)=>compare(v,b[i],path+'.'+i));return;}
 if(a&&b&&typeof a==='object'&&typeof b==='object'){assert.deepEqual(Object.keys(a),Object.keys(b));for(const k of Object.keys(a))compare((a as Record<string,unknown>)[k],(b as Record<string,unknown>)[k],path+'.'+k);return;}
 assert.deepEqual(a,b,path);
}
if(backend){
 const initializationStart=performance.now();
 const kernel=backend==='rust'?await loadRustParticles():undefined;
 const initializationMS=performance.now()-initializationStart;
 let data:unknown;const start=performance.now();
 try{
  if(name.startsWith('cell-')){
   const n=Number(name.slice(5)),ions:CoulombIon[]=Array.from({length:n},(_,i)=>({massU:i%2?84:40,chargeState:1,velocity:[1000*Math.sin(i),800*Math.cos(i),30*i]}));
   let state=42,draws=0;const random=()=>{draws++;state=(Math.imul(1664525,state)+1013904223)>>>0;return state/4294967296;};
   const energy=()=>ions.reduce((s,p)=>s+p.massU*p.velocity.reduce((s,v)=>s+v*v,0),0);
   const momentum=()=>[0,1,2].map(j=>ions.reduce((s,p)=>s+p.massU*p.velocity[j],0));
   const initialEnergy=energy(),initialMomentum=momentum(),momentumScale=ions.reduce((s,p)=>s+p.massU*Math.hypot(...p.velocity),0);
   const states=[];
   for(let i=0;i<200;i++){
    const diagnostics=collideCoulombCell(ions,1e18,10,1e-7,random,undefined,'takizuka-abe',kernel);
    if(i%20===0||i===199){
     const energyResidual=(energy()-initialEnergy)/initialEnergy,momentumResidual=momentum().map((v,j)=>(v-initialMomentum[j])/momentumScale);
     assert.ok(Math.abs(energyResidual)<1e-12&&momentumResidual.every(v=>Math.abs(v)<1e-12),'Pair conservation failed.');
     states.push({diagnostics,energyResidual,momentumResidual,velocities:ions.map(p=>[...p.velocity])});
    }
   }
   data={draws,states};
  }else{
   const c={...DEFAULT_DOUBLEWELL,particlesPerSpecies:128,duration:2e-5,collisionMethod:name as 'fixed'|'adaptive'|'axisymmetric'};
   const {collisionBackend:_,...result}=simulateDoublewell(c,'interactive',kernel);data=result;
  }
  const elapsedMS=performance.now()-start;
  const record={elapsedMS,initializationMS,totalMS:elapsedMS+initializationMS,peakRSSBytes:process.resourceUsage().maxRSS*1024,backend:kernel?.provenance??{backend:'typescript-reference'},data};
  writeFileSync(output,JSON.stringify(record)+'\n',{flag:'wx'});
 }finally{kernel?.dispose();}
}else{
 if(!output)throw new Error('Supply a fresh benchmark directory.');
 mkdirSync(output);const paths=['scripts/benchmark-rust-particles.ts','scripts/load-rust-particles.ts','src/coulomb.ts','src/rust-coulomb.ts',
  ...readdirSync('src').filter(p=>p.endsWith('.ts')).map(p=>'src/'+p),
  ...['src/lib.rs','src/resident.rs','src/cell.rs','src/partition.rs','src/moments.rs','src/random.rs','src/regime.rs','src/contact.rs','src/contact_poly.rs','Cargo.toml','Cargo.lock','rust-toolchain.toml'].map(p=>'scientific/rust-particles/'+p)];
 const files=[...new Set(paths)],result={status:'running',qualified:false,node:process.version,platform:process.platform,arch:process.arch,
  tolerances:{relative:1e-10,absolute:1e-12},sourceSHA256:Object.fromEntries(files.map(p=>[p,hash(readFileSync(p))])),cases:[] as unknown[]};
 const save=()=>writeFileSync(resolve(output,'benchmark.json'),JSON.stringify(result,null,2)+'\n');save();
 try{
  for(const p of files){const dest=resolve(output,'source',p);mkdirSync(resolve(dest,'..'),{recursive:true});writeFileSync(dest,readFileSync(p));}
  for(const c of ['cell-8','cell-128','cell-2048','fixed','adaptive','axisymmetric']){
   const samples:Record<string,{elapsedMS:number;initializationMS:number;totalMS:number;peakRSSBytes:number;data:unknown}[]>={rust:[],'typescript-reference':[]};
   for(let trial=0;trial<3;trial++){
    for(const b of ['typescript-reference','rust']){
     const path=resolve(output,`${c}-${trial}-${b}.json`),run=spawnSync(process.execPath,['--import','tsx',script,path,b,c],{encoding:'utf8',timeout:120000});
     writeFileSync(path+'.log',run.stdout+run.stderr);assert.equal(run.status,0,run.stderr);samples[b].push(JSON.parse(readFileSync(path,'utf8')));
    }
    compare(samples.rust[trial].data,samples['typescript-reference'][trial].data,c);
   }
   const median=(x:number[])=>x.sort((a,b)=>a-b)[1];
   const medians=Object.fromEntries(Object.entries(samples).map(([b,values])=>[b,{elapsedMS:median(values.map(v=>v.elapsedMS)),initializationMS:median(values.map(v=>v.initializationMS)),totalMS:median(values.map(v=>v.totalMS)),peakRSSBytes:median(values.map(v=>v.peakRSSBytes))}]));
   result.cases.push({name:c,allRetainedStatesMatch:true,trials:3,medians,speedup:medians['typescript-reference'].elapsedMS/medians.rust.elapsedMS,totalSpeedup:medians['typescript-reference'].totalMS/medians.rust.totalMS});save();
  }
  result.status='complete';
 }catch(error){result.status='failed';Object.assign(result,{error:String(error)});throw error;}finally{save();}
}
