import test from 'node:test';
import assert from 'node:assert/strict';
import {adaptiveCollisionCells,collisionDensityDiagnostics} from '../../src/studies/marathon/reference/collision-locality.js';
import {collideCoulombCell,type CoulombScatteringMethod} from '../../src/studies/marathon/reference/coulomb.js';
import {AMU,type Vec} from '../../src/studies/marathon/reference/physics.js';
import {DEFAULT_DOUBLEWELL,simulateDoublewell,validateDoublewell} from '../../src/studies/marathon/reference/doublewell-dynamics.js';

import {axisymmetricCollisionCells,collideAxisymmetricCell,cylindricalVelocity} from '../../src/studies/marathon/reference/axisymmetric-collisions.ts';
import {executeSeed} from '../../src/studies/marathon/reference/convergence.ts';

function cloud(){
 const points:{position:Vec;velocity:Vec;massU:number;chargeState:number}[]=[];
 for(let x=-4;x<=4;x++)for(let y=-4;y<=4;y++)if(x*x+y*y<25)for(let z=0;z<6;z++)
  points.push({position:[x/5,y/5,(z+.5)/6],velocity:[100*x+700,200*y-500,400*z+100],massU:points.length%2?40:84,chargeState:1});
 return points;
}
const settings={radius:1,length:1,weight:2,target:32,maxDepth:15};

test('adaptive geometric leaves partition representatives once with exact physical inventory and disjoint bounds',()=>{
 const points=cloud(),cells=adaptiveCollisionCells(points,settings);
 assert.ok(cells.length>1);
 assert.equal(cells.flatMap(c=>c.ions).length,points.length);
 assert.equal(new Set(cells.flatMap(c=>c.ions)).size,points.length);
 for(const c of cells){
  assert.ok(c.volumeM3>0&&c.depth<=settings.maxDepth);
  assert.ok(c.ions.length>=settings.target/4);
  assert.equal(c.densityM3*c.volumeM3,c.ions.length*settings.weight);
  for(const p of c.ions)for(let axis=0;axis<3;axis++)assert.ok(p.position[axis]>=c.bounds.low[axis]&&p.position[axis]<=c.bounds.high[axis]);
 }
 for(let i=0;i<cells.length;i++)for(let j=0;j<i;j++)assert.ok([0,1,2].some(axis=>
  cells[i].bounds.low[axis]>=cells[j].bounds.high[axis]||cells[j].bounds.low[axis]>=cells[i].bounds.high[axis]));
 assert.ok(cells.reduce((sum,c)=>sum+c.volumeM3,0)<=Math.PI*(1+1e-13));
 assert.equal(collisionDensityDiagnostics(cells,settings.weight).representedInventory,points.length*settings.weight);
});

test('adaptive leaf pairing preserves exact mixed-ion kinetic invariants without a torque projection',()=>{
 const points=cloud(),momentum=()=>[0,1,2].map(axis=>points.reduce((sum,p)=>sum+p.massU*AMU*p.velocity[axis],0));
 const energy=()=>points.reduce((sum,p)=>sum+p.massU*AMU*p.velocity.reduce((s,v)=>s+v*v,0)/2,0);
 const beforeP=momentum(),beforeE=energy();let state=42;
 const random=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296;};
 let pairs=0;
 for(const cell of adaptiveCollisionCells(points,{...settings,weight:1e15}))
  pairs+=collideCoulombCell(cell.ions,cell.densityM3,10,1e-5,random).pairs;
 assert.ok(pairs>100);
 assert.ok(Math.abs(energy()/beforeE-1)<1e-13);
 for(let i=0;i<3;i++)assert.ok(Math.abs(momentum()[i]-beforeP[i])<1e-12*Math.max(Math.abs(beforeP[i]),1e-30));
});

test('adaptive depth bounds stop an unresolved point cluster with finite density rather than shrinking without limit',()=>{
 const points=Array.from({length:32},()=>({position:[0,0,.5] as Vec}));
 const cells=adaptiveCollisionCells(points,{...settings,target:16,maxDepth:3});
 assert.equal(cells.length,1);assert.equal(cells[0].depth,3);
 assert.ok(Number.isFinite(cells[0].densityM3));assert.ok(cells[0].ions.length>16);
});

test('legacy missing-method configurations retain the fixed collision trajectories exactly',()=>{
 const c={...DEFAULT_DOUBLEWELL,particlesPerSpecies:32,duration:4e-6};
 const legacy=simulateDoublewell(c),explicit=simulateDoublewell({...c,collisionMethod:'fixed'});
 assert.deepEqual(legacy.history,explicit.history);
 assert.deepEqual(legacy.species,explicit.species);
 assert.deepEqual(legacy.conservation,explicit.conservation);
 assert.equal(legacy.spatialCollision.method,'fixed');
});

test('actual adaptive pulse preserves source/sink inventories and signed flux budgets while exposing numerical torque',()=>{
 const r=simulateDoublewell({...DEFAULT_DOUBLEWELL,collisionMethod:'adaptive',collisionTarget:32,
  particlesPerSpecies:64,duration:2e-5});
 assert.ok(r.collisions.pairs>100);
 assert.ok(r.collisions.maxPairSeparationM>0&&r.collisions.pairSeparationSquaredSumM2>0);
 for(const h of r.history)for(const s of h.species)assert.equal(s.active+s.wall+s.end+s.source,64);
 assert.ok(r.conservation.maxEnergyResidual<3e-6);
 assert.ok(r.conservation.maxCorrectedMomentumResidual<3e-6);
 assert.equal(r.spatialCollision.method,'adaptive');
 assert.ok(!r.metrics.some(m=>m.label.includes('Collision cell width')||m.label.includes('Axial cell length')));
 assert.equal(r.metrics.find(m=>m.label==='Adaptive target occupancy')!.value,32);
 const active=r.species.reduce((sum,s)=>sum+s.active,0),weight=r.spatialCollision.initial.representedInventory/128;
 assert.equal(r.spatialCollision.final.representedInventory,active*weight);
 assert.ok(r.assumptions.some(s=>s.includes('Leaves selected by position can bias density')));
});

test('density moment export separates empirical self-counting and preserves undefined empty-cell estimates',()=>{
 const cell={ions:[{},{},{}],volumeM3:4},d=collisionDensityDiagnostics([cell],2);
 assert.equal(d.empiricalDensitySquaredIntegral,9);
 assert.equal(d.selfExcludedDensitySquaredIntegral,6);
 const empty=collisionDensityDiagnostics([],2);
 assert.equal(empty.representedInventory,0);assert.equal(empty.markerMeanCellDensityM3,null);
 assert.equal(empty.minimumOccupancy,null);
 const r=simulateDoublewell({...DEFAULT_DOUBLEWELL,collisions:false,duration:1e-7});
 assert.ok(Number.isNaN(r.metrics.find(m=>m.label==='RMS pair separation')!.value));
});

test('locality settings enforce actual partition and configuration invariants',()=>{
 assert.throws(()=>adaptiveCollisionCells([{position:[2,0,0] as Vec}],settings),/inside/);
 assert.throws(()=>adaptiveCollisionCells([], {...settings,maxDepth:25}),/depth/);
 assert.throws(()=>validateDoublewell({...DEFAULT_DOUBLEWELL,collisionMethod:'unknown' as 'fixed'}),/locality/);
 assert.throws(()=>validateDoublewell({...DEFAULT_DOUBLEWELL,collisionTarget:2}),/locality/);
 assert.throws(()=>validateDoublewell({...DEFAULT_DOUBLEWELL,collisionMaxDepth:NaN}),/locality/);
});

const rng=(seed:number)=>()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296;};
const close=(a:number,b:number,tolerance=1e-11)=>assert.ok(Math.abs(a-b)<=tolerance*Math.max(1,Math.abs(a),Math.abs(b)),`${a} != ${b}`);
const ring=(r:number,phi:number,v:Vec,massU=40,z=.2)=>({massU,chargeState:1,
 position:[r*Math.cos(phi),r*Math.sin(phi),z] as Vec,
 velocity:[v[0]*Math.cos(phi)-v[1]*Math.sin(phi),v[0]*Math.sin(phi)+v[1]*Math.cos(phi),v[2]] as Vec});

test('ring wrapper forwards the selected angular law and retains the physical finite-gap torque',()=>{
 const initial=Array.from({length:17},(_,i)=>ring(.05+.002*i,i*.61,[1200-i*500,500+i*61,3000-i*101],i%2?84:40));
 const finalByMethod:Vec[][]=[];
 for(const method of ['takizuka-abe','nanbu'] as CoulombScatteringMethod[]){
  const ions=structuredClone(initial),local=initial.map(p=>({...p,velocity:cylindricalVelocity(p.position,p.velocity)}));
  const before=ions.reduce((sum,p)=>sum+p.massU*AMU*(p.position[0]*p.velocity[1]-p.position[1]*p.velocity[0]),0);
  let torque=0;
  const actual=collideAxisymmetricCell(ions,1e19,10,2e-6,rng(57),(a,b,impulse)=>{
   torque+=(Math.hypot(a.position[0],a.position[1])-Math.hypot(b.position[0],b.position[1]))*impulse[1];
  },method);
  const expected=collideCoulombCell(local,1e19,10,2e-6,rng(57),undefined,method);
  assert.deepEqual(actual,expected);
  ions.forEach((p,i)=>cylindricalVelocity(p.position,p.velocity).forEach((v,k)=>close(v,local[i].velocity[k])));
  const after=ions.reduce((sum,p)=>sum+p.massU*AMU*(p.position[0]*p.velocity[1]-p.position[1]*p.velocity[0]),0);
  assert.ok(Math.abs(after-before-torque)<1e-36,'raw torque remains the measured radial-gap impulse; no projection');
  finalByMethod.push(ions.map(p=>p.velocity));
 }
 assert.notDeepEqual(finalByMethod[0],finalByMethod[1],'the new method must actually reach the ring collision backend');
});

test('independently refined radial and axial meshes retain exact full-cylinder volumes and particle weights',()=>{
 for(const radialCells of [3,6,12])for(const axialCells of [3,9,18]){
  const radius=.2,length=.6,weight=7e12;
  const ions=Array.from({length:radialCells*axialCells},(_,i)=>ring((i%radialCells+.5)*radius/radialCells,i*.17,[0,0,0],40,(Math.floor(i/radialCells)+.5)*length/axialCells));
  const cells=axisymmetricCollisionCells(ions,{radius,length,weight,radialCells,axialCells});
  assert.equal(cells.length,radialCells*axialCells);
  close(cells.reduce((sum,c)=>sum+c.volumeM3,0),Math.PI*radius**2*length,1e-14);
  close(cells.reduce((sum,c)=>sum+c.volumeM3*c.densityM3,0),ions.length*weight,1e-14);
 }
});

test('live and convergence paths honor explicit axial locality without changing collisionless trajectories',()=>{
 const c={...DEFAULT_DOUBLEWELL,collisionMethod:'axisymmetric' as const,collisionSourceAligned:true,
  cellsAcross:6,particlesPerSpecies:32,duration:2e-7,dt:1e-7,collisions:false};
 const a=simulateDoublewell({...c,collisionAxialCells:3}),b=simulateDoublewell({...c,collisionAxialCells:9});
 assert.equal(a.spatialCollision.nominalRadialCells,6);assert.equal(b.spatialCollision.nominalRadialCells,6);
 assert.equal(a.spatialCollision.nominalAxialCells,3);assert.equal(b.spatialCollision.nominalAxialCells,9);
 assert.deepEqual(a.history,b.history);assert.deepEqual(a.species,b.species);
 const record=executeSeed({id:'independent-axial',config:{...c,collisionAxialCells:9}},42);
 assert.equal(record.status,'complete');assert.equal(record.numericalGeometry?.baseAxialCells,9);
 close(record.numericalGeometry!.baseAxialLengthM,c.length/9);
});
