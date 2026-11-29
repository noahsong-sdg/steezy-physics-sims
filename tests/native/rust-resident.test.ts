import test from 'node:test';
import assert from 'node:assert/strict';
import {loadRustParticles} from '../../scripts/load-rust-particles.js';
import {DEFAULT_DOUBLEWELL,simulateDoublewell,type DoublewellConfig} from '../../src/doublewell-dynamics.js';
function near(a:unknown,b:unknown,path='root'){
 if(typeof a==='number'&&typeof b==='number'){
  if(!Number.isFinite(a)||!Number.isFinite(b)){assert.ok(Object.is(a,b),path);return;}
  assert.ok(Math.abs(a-b)<=1e-10*Math.max(Math.abs(a),Math.abs(b))+1e-12,`${path}: ${a} vs ${b}`);return;
 }
 if(Array.isArray(a)&&Array.isArray(b)){assert.equal(a.length,b.length,path);a.forEach((v,i)=>near(v,b[i],path+'.'+i));return;}
 if(a&&b&&typeof a==='object'&&typeof b==='object'){assert.deepEqual(Object.keys(a),Object.keys(b),path);for(const k of Object.keys(a))near((a as Record<string,unknown>)[k],(b as Record<string,unknown>)[k],path+'.'+k);return;}
 assert.deepEqual(a,b,path);
}
test('resident steps preserve complete seeded physical results',async()=>{
 for(const settings of [
  {collisionMethod:'fixed'},{collisionMethod:'adaptive'},
  {boundary:'closed',collisions:false,duration:2e-4,rotationMode:'common',rotationRadS:1e5},
  {boundary:'open',collisions:false,duration:2e-4,sourceRadius:.19},
  {boundary:'closed',collisions:false,voltage:0,magneticT:0},
 ] as Partial<DoublewellConfig>[]){
  const c={...DEFAULT_DOUBLEWELL,particlesPerSpecies:16,duration:1e-5,...settings},kernel=await loadRustParticles(true);
  try{
   const frames:number[][][]=[],referenceFrames:number[][][]=[];
   const observe=(target:number[][][])=>(_t:number,particles:readonly {position:readonly number[];velocity:readonly number[];active:boolean}[])=>{
    const rows=particles.map(p=>[...p.position,...p.velocity,Number(p.active)]);assert.ok(rows.every(row=>row.every(Number.isFinite)));target.push(rows);
   };
   const a=simulateDoublewell(c,'interactive',undefined,observe(referenceFrames)),{collisionBackend:_,...b}=simulateDoublewell(c,'interactive',kernel,observe(frames));near(a,b);assert.equal(frames.length,referenceFrames.length);
   let positionError=0,velocityError=0;
   frames.forEach((frame,t)=>frame.forEach((row,i)=>row.forEach((v,j)=>{
    const expected=referenceFrames[t][i][j],error=Math.abs(v-expected);
    if(j===6)assert.equal(v,expected);
    else {if(j<3)positionError=Math.max(positionError,error);else velocityError=Math.max(velocityError,error);
     assert.ok(error<=1e-10*Math.max(Math.abs(v),Math.abs(expected))+(j<3?1e-12:1e-8),`frame ${t}, particle ${i}, component ${j}: ${v} vs ${expected}`);}
   })));
   console.log(JSON.stringify({settings,positionErrorM:positionError,velocityErrorMS:velocityError}));
   assert.ok(kernel.resident!.statistics.bulkParticleSteps>0);
   if(settings.duration===2e-4)assert.ok(kernel.resident!.statistics.boundaryParticleSteps>0);
  }finally{kernel.dispose();}
 }
});
test('resident legacy selectors and timestep refinements retain the reference results',async()=>{
 for(const dt of [2e-7,1e-7,5e-8]){
  const c={...DEFAULT_DOUBLEWELL,particlesPerSpecies:16,dt,duration:1e-5};delete c.randomSource;delete c.collisionScattering;
  const kernel=await loadRustParticles(true);
  try{const a=simulateDoublewell(JSON.parse(JSON.stringify(c))),{collisionBackend:_,...b}=simulateDoublewell(c,'interactive',kernel);near(a,b);}finally{kernel.dispose();}
 }
});
test('resident arrays remain shared and failed steps preserve their state',async()=>{
 const kernel=await loadRustParticles(true),ion={massU:40,chargeState:1,position:[0,0,.2] as [number,number,number],velocity:[1,2,3] as [number,number,number],active:true};
 try{kernel.resident!.attach([ion]);const position=ion.position,velocity=ion.velocity;
  kernel.resident!.advance(1e-7,{...DEFAULT_DOUBLEWELL,voltage:0,magneticT:0},false);
  assert.equal(position,ion.position);assert.equal(velocity,ion.velocity);assert.ok(position[0]>0);
  // A zero-time contact can replace the position array on the same ion object.
  ion.position=[.1,0,.2];kernel.resident!.write(ion,ion);
  assert.equal((ion.position as unknown as Float64Array).buffer,(position as unknown as Float64Array).buffer);assert.equal((ion.velocity as unknown as Float64Array).buffer,(velocity as unknown as Float64Array).buffer);
  assert.equal(ion.position[0],.1);
  const before=[...position,...velocity];assert.throws(()=>kernel.resident!.advance(NaN,DEFAULT_DOUBLEWELL,false));assert.deepEqual([...position,...velocity],before);
  assert.throws(()=>kernel.resident!.attach([ion]),/one ensemble/);
 }finally{kernel.dispose();}
 assert.throws(()=>kernel.resident!.advance(1e-7,DEFAULT_DOUBLEWELL,false),/disposed/);
});
test('resident unsupported collision coordinates fail before a run',async()=>{
 const kernel=await loadRustParticles(true);try{assert.throws(()=>simulateDoublewell({...DEFAULT_DOUBLEWELL,collisionMethod:'axisymmetric'},'interactive',kernel),/Cartesian/);}finally{kernel.dispose();}
});
