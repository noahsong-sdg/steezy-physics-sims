import {existsSync} from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {readSicTransport,readSicVacancyTransport} from '../../src/studies/antares/antares-transport.js';
import {transportWorkedCalculation} from '../../src/studies/antares/antares-transport-ui.js';
const raw=(name:string)=>JSON.parse(readFileSync(antaresRecordPath(`${name}`),'utf8'));
const names=['antares-sic-transport.json','antares-sic-transport-l12-carbon-vacancy-1920ps.json','antares-sic-transport-l24-fixed-width-480ps.json'];
test('worked SI calculation reproduces both recorded branches rather than averaging gradients',()=>{
 for(const name of names){
  const data=name.includes('vacancy')?readSicVacancyTransport(raw(name)):readSicTransport(raw(name));
  const c=transportWorkedCalculation(data);
  assert.ok(Math.abs(c.areaM2-data.parameters.box_lengths_A[0]*data.parameters.box_lengths_A[1]*1e-20)<1e-30);
  c.branches.forEach((branch,i)=>assert.ok(Math.abs(branch.conductivity!-data.analysis.result.branches[i].conductivity_W_per_mK!)<1e-9));
  assert.ok(Math.abs(c.branches.reduce((sum,b)=>sum+b.conductivity!/2,0)-data.analysis.result.conductivity_W_per_mK!)<1e-9);
 }
});

function antaresRecordPath(name:string){const shipped=new URL(`../../web-assets/data/${name}`,import.meta.url);return existsSync(shipped)?shipped:new URL(`../fixtures/antares/${name}`,import.meta.url);}
