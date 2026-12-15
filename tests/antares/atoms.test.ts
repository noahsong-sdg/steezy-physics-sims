import {existsSync} from 'node:fs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as T from 'three';
import {readSicPilot,readSicTransportAtoms,readSicVacancyTransportAtoms,buildSicSnapshots} from '../../src/studies/antares/antares-atoms.js';
import {readSicTransport,readSicVacancyTransport} from '../../src/studies/antares/antares-transport.js';

const record=()=>JSON.parse(readFileSync(new URL('../fixtures/antares/antares-sic-pilot.json',import.meta.url),'utf8')) as unknown;
const transportRecord=()=>readSicTransport(JSON.parse(readFileSync(new URL('../../web-assets/data/antares-sic-transport-l12-480ps.json',import.meta.url),'utf8')));
const transportAtoms=()=>JSON.parse(readFileSync(new URL('../../web-assets/data/antares-sic-transport-l12-480ps-atoms.json',import.meta.url),'utf8')) as unknown;
test('synthetic vacancy snapshots require the correct species imbalance and complete run identity',()=>{
 // Reader/renderer fixture only; no vacancy dynamics or conductivity is inferred.
 const raw=JSON.parse(JSON.stringify(transportRecord()));
 raw.run='synthetic-vacancy-snapshot-fixture';
 raw.parameters.atoms=863;
 raw.parameters.vacancy={species:'C',count:1,original_lattice_sites:864,fraction_of_original_sites:1/864,
  removed_atom_id:256,initial_position_A:[7.63,7.63,14.17],
  selection:'carbon nearest the first periodic heat-path midpoint',
  identity_basis:'initial perfect lattice before atom-ID compaction'};
 for(const key of ['vacancy-perfect-lattice.data','vacancy-initial.data'])raw.sourceSha256[key]='a'.repeat(64);
 const transport=readSicVacancyTransport(raw),snapshots=JSON.parse(JSON.stringify(transportAtoms()));
 Object.assign(snapshots,{run:transport.run,parameters:transport.parameters,sourceSha256:transport.sourceSha256});
 const removed=snapshots.species.indexOf(2);
 snapshots.species.splice(removed,1);
 for(const frame of snapshots.frames)frame.positions.splice(removed,1);
 const data=readSicVacancyTransportAtoms(snapshots,transport);
 assert.equal(data.species.filter(s=>s===1).length,432);
 assert.equal(data.species.filter(s=>s===2).length,431);
 const model=buildSicSnapshots(data);
 assert.deepEqual(model.root.children.filter((mesh):mesh is T.InstancedMesh=>mesh instanceof T.InstancedMesh).map(mesh=>mesh.count),[432,431]);
 model.frame(data.frames.length-1);model.dispose();
 assert.throws(()=>readSicTransportAtoms(snapshots,transport),/do not match/);
 snapshots.species[removed]=1;
 assert.throws(()=>readSicVacancyTransportAtoms(snapshots,transport),/do not match/);
 snapshots.species[removed]=2;snapshots.run='stale-perfect-record';
 assert.throws(()=>readSicVacancyTransportAtoms(snapshots,transport),/do not match/);
});
test('transport snapshots retain their complete record identity and use actual positions',()=>{
 const data=readSicTransportAtoms(transportAtoms(),transportRecord());
 assert.equal(data.frames.length,161);assert.equal(data.frames[0].timePs,0);assert.equal(data.frames.at(-1)!.timePs,480);
 assert.equal(data.species.length,864);
 const model=buildSicSnapshots(data),matrix=new T.Matrix4();
 for(const index of [0,160]){
  model.frame(index);(model.root.children[0] as T.InstancedMesh).getMatrixAt(0,matrix);
  const position=new T.Vector3().setFromMatrixPosition(matrix);
  const expected=data.frames[index].positions[data.species.indexOf(1)].map((x,j)=>x-(data.boundsA[j][0]+data.boundsA[j][1])/2);
  assert.ok(position.distanceTo(new T.Vector3(...expected as [number,number,number]))<1e-5);
 }
 model.dispose();assert.throws(()=>readSicPilot(data),/incomplete or invalid/);
});
test('stale identity and incomplete transport snapshots cannot inherit reference labels',()=>{
 const canonical=transportRecord();
 assert.throws(()=>readSicTransportAtoms(record(),canonical),/do not match/);
 for(const change of [
  (data:ReturnType<typeof readSicTransportAtoms>)=>{data.run='another-run';},
  (data:ReturnType<typeof readSicTransportAtoms>)=>{data.frames.pop();},
  (data:ReturnType<typeof readSicTransportAtoms>)=>{data.frames[0].positions[0][0]=NaN;},
  (data:ReturnType<typeof readSicTransportAtoms>)=>{data.sourceSha256['energy.dat']='0'.repeat(64);},
  (data:ReturnType<typeof readSicTransportAtoms>)=>{data.checks.half_stability=false;},
 ]){
  const data=readSicTransportAtoms(transportAtoms(),canonical);change(data);
  assert.throws(()=>readSicTransportAtoms(data,canonical),/do not match/);
 }
});
test('the published atomic record retains the measured duration and species counts',()=>{
 const data=readSicPilot(record());
 assert.equal(data.species.length,512);
 assert.equal(data.species.filter(x=>x===1).length,256);
 assert.equal(data.frames[0].timePs,0);
 assert.equal(data.frames.at(-1)!.timePs,30);
 assert.equal(data.frames.length,101);
 assert.equal(data.temperature.length,1001);
});
test('the renderer uses recorded positions at both ends without interpolation',()=>{
 const data=readSicPilot(record()),model=buildSicSnapshots(data),matrix=new T.Matrix4();
 const silicon=model.root.children[0] as T.InstancedMesh;
 for(const index of [0,data.frames.length-1]){
  model.frame(index);silicon.getMatrixAt(0,matrix);
  const position=new T.Vector3().setFromMatrixPosition(matrix);
  const first=data.species.indexOf(1),expected=data.frames[index].positions[first].map((x,j)=>x-(data.boundsA[j][0]+data.boundsA[j][1])/2);
  assert.ok(position.distanceTo(new T.Vector3(...expected as [number,number,number]))<1e-5);
 }
 assert.throws(()=>model.frame(data.frames.length),RangeError);
});
test('truncated or nonfinite trajectory records cannot reach the renderer',()=>{
 const data=readSicPilot(record());
 data.frames[1].positions.pop();assert.throws(()=>readSicPilot(data),/incomplete or invalid/);
 const second=readSicPilot(record());second.frames[0].positions[0][0]=NaN;
 assert.throws(()=>readSicPilot(second),/incomplete or invalid/);
});
test('prepared records preserve the common state and equal displayed snapshot times',()=>{
 const load=(name:string)=>readSicPilot(JSON.parse(readFileSync(antaresRecordPath(`${name}`),'utf8')));
 const coarse=load('antares-sic-prepared-0075.json'),fine=load('antares-sic-prepared-00375.json');
 for(const data of [coarse,fine]){
  assert.equal(data.summary.atoms,864);assert.equal(data.frames.length,101);
  assert.ok(Object.values(data.verification.checks).every(Boolean));
 }
 assert.deepEqual(coarse.boundsA,fine.boundsA);assert.deepEqual(coarse.frames[0],fine.frames[0]);
 for(let i=0;i<coarse.frames.length;i++)assert.ok(Math.abs(coarse.frames[i].timePs-fine.frames[i].timePs)<1e-10);
 assert.equal(coarse.summary.timestep_fs,.075);assert.equal(fine.summary.timestep_fs,.0375);
});
test('replaced snapshot geometry and GPU instances can be released',()=>{
 const model=buildSicSnapshots(readSicPilot(record()));let geometries=0,materials=0,instances=0;
 for(const object of model.root.children as (T.Mesh|T.LineSegments)[]){
  object.geometry.addEventListener('dispose',()=>geometries++);
  (object.material as T.Material).addEventListener('dispose',()=>materials++);
  if(object instanceof T.InstancedMesh)object.addEventListener('dispose',()=>instances++);
 }
 model.dispose();assert.equal(geometries,3);assert.equal(materials,3);assert.equal(instances,2);
 assert.equal(model.root.children.length,0);
});

function antaresRecordPath(name:string){const shipped=new URL(`../../web-assets/data/${name}`,import.meta.url);return existsSync(shipped)?shipped:new URL(`../fixtures/antares/${name}`,import.meta.url);}

test('curated trajectories reject the other duration and preserve exact transport identity',()=>{
 const load=(name:string)=>JSON.parse(readFileSync(new URL(`../../web-assets/data/${name}`,import.meta.url),'utf8'));
 const reference=readSicTransport(load('antares-sic-transport-l12-1920ps.json'));
 assert.throws(()=>readSicTransportAtoms(transportAtoms(),reference));
 const vacancy=readSicVacancyTransport(load('antares-sic-transport-l12-carbon-vacancy-1920ps.json'));
 const snapshots=readSicVacancyTransportAtoms(load('antares-sic-transport-l12-carbon-vacancy-1920ps-atoms.json'),vacancy);
 assert.equal(snapshots.frames.at(-1)!.timePs,1920);
 assert.equal(snapshots.parameters.atoms,863);
});
