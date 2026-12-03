import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {atomicStoppingCrossSection,litStoppingCrossSection,DEUTERON_STOPPING_PROVENANCE} from '../src/apps/marathon/beam/deuteron-stopping.js';

const close=(a:number,b:number)=>assert.ok(Math.abs(a-b)<=3e-14*Math.abs(b),`${a} != ${b}`);
test('nuclear table lookup preserves the original linear interpolation across its public domain',()=>{
 const source=readFileSync('src/apps/marathon/beam/deuteron-stopping.ts','utf8');
 const tableSource=source.match(/const NUCLEAR_TABLE=\[([\s\S]*?)\] as const;/)![1];
 const table=[...tableSource.matchAll(/\[([^\]]+)\]/g)].map(row=>row[1].split(',').map(Number));
 assert.equal(table.length,104);
 // Independent original bottom-up scan; share data, never the lookup algorithm.
 const original=(energy:number,z:1|3,mass:number)=>{
  const rm=(2+mass)*Math.cbrt(z),reduced=32.536*mass*energy/(z*rm);
  let value=table[0][1];
  if(reduced<table[0][0])for(let i=table.length-2;i>=0;i--){
   const [highX,highY]=table[i],[lowX,lowY]=table[i+1];
   if(reduced<=highX){value=(highY-lowY)*(reduced-lowX)/(highX-lowX)+lowY;break;}
  }
  return value*8.462*z*2/rm*1e-22;
 };
 const {minimumEnergyKeV:min,maximumEnergyKeV:max}=DEUTERON_STOPPING_PROVENANCE;
 for(const z of [1,3] as const)for(const mass of [1e-300,.001,1,2,3,7,1e300,Number.MAX_VALUE]){
  const energies=[min,max,...Array.from({length:201},(_,i)=>min*(max/min)**(i/200))];
  for(let i=0;i<table.length-1;i++)for(const reduced of [table[i][0],(table[i][0]+table[i+1][0])/2]){
   const energy=reduced*z*((2+mass)*Math.cbrt(z))/(32.536*mass);
   if(energy>=min&&energy<=max)energies.push(energy*(1-Number.EPSILON),energy,energy*(1+Number.EPSILON));
  }
  for(const energy of energies.filter(e=>e>=min&&e<=max))
   assert.equal(atomicStoppingCrossSection(energy,z,mass).nuclearKeVM2,original(energy,z,mass));
 }
 for(const energy of [NaN,Infinity,-1,0,min-Number.EPSILON,max+1])
  assert.throws(()=>atomicStoppingCrossSection(energy,1,2),RangeError);
 for(const mass of [NaN,Infinity,-1,0])assert.throws(()=>atomicStoppingCrossSection(100,1,mass),RangeError);
});
test('adapted stopping matches compiled original pinned Geant4 function bodies in physical units',()=>{
 const reference=JSON.parse(readFileSync('tests/fixtures/geant4-stopping-v23.json','utf8'));
 for(const row of reference){
  const result=litStoppingCrossSection(row.energyKeV);
  close(result.electronicKeVM2,row.electronicKeVM2);
  close(result.nuclearKeVM2,row.nuclearKeVM2);
  assert.equal(result.totalKeVM2,result.electronicKeVM2+result.nuclearKeVM2);
 }
});

test('source low-energy electronic continuation has exact square-root velocity scaling',()=>{
 const a=litStoppingCrossSection(1),b=litStoppingCrossSection(4);
 close(b.electronicKeVM2,2*a.electronicKeVM2);
 // Nuclear recoil remains a separate positive channel and has a different slope.
 assert.ok(a.nuclearKeVM2>b.nuclearKeVM2);
 assert.ok(a.nuclearKeVM2>0&&b.nuclearKeVM2>0);
 const left=litStoppingCrossSection(20-1e-7),right=litStoppingCrossSection(20+1e-7);
 assert.ok(Math.abs(left.electronicKeVM2/right.electronicKeVM2-1)<1e-8);
});

test('material stopping is independent of tritium reaction loading; isotope mass changes only recoil channel',()=>{
 const li7=litStoppingCrossSection(100,7,3),li6=litStoppingCrossSection(100,6,3);
 assert.equal(li7.electronicKeVM2,li6.electronicKeVM2);
 assert.notEqual(li7.nuclearKeVM2,li6.nuclearKeVM2);
 // This dimensional reference corresponds to ~1.45 keV per 10^21 formula units/m².
 assert.ok(li7.totalKeVM2*1e21>1&&li7.totalKeVM2*1e21<2);
});

test('stopping rejects unsupported tail/incident energies rather than silently extrapolating',()=>{
 const p=DEUTERON_STOPPING_PROVENANCE;
 assert.ok(litStoppingCrossSection(p.minimumEnergyKeV).totalKeVM2>0);
 assert.ok(litStoppingCrossSection(p.maximumEnergyKeV).totalKeVM2>0);
 for(const value of [0,-1,.8,500.001,NaN,Infinity])
  assert.throws(()=>litStoppingCrossSection(value),RangeError);
 assert.throws(()=>litStoppingCrossSection(100,0),RangeError);
 assert.throws(()=>litStoppingCrossSection(100,7,Infinity),RangeError);
 assert.match(p.assumptions,/does not include measured LiT chemical corrections/);
});
