import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {JSDOM} from 'jsdom';
import {understandingPage} from '../scripts/understanding-page.mjs';
import {numberedTutorials} from '../src/guide-topics.js';

test('the existing thermal tutorial explains boundary moments and separates heat from mechanical work',t=>{
 const source=readFileSync('docs/UNDERSTANDING-MASS-SPINNER-03.md','utf8');
 const tutorial=numberedTutorials.find(item=>item.number==='03')!;
 const dom=new JSDOM(understandingPage(source,'a'.repeat(40),tutorial));t.after(()=>dom.window.close());
 const doc=dom.window.document;
 assert.equal(doc.getElementById('wall-crossing-energy')?.tagName,'H3');
 assert.equal(doc.getElementById('wall-work-and-heat')?.tagName,'H3');
 for(const label of ['Incident particle flux from a local Maxwellian','Laboratory energy flux and wall mechanical power per area','Wall heat is thermal exchange plus tangential slip dissipation']){
  assert.ok(doc.querySelector(`math[aria-label="${label}"]`),label);
 }
 const answer=[...doc.querySelectorAll('details')].find(item=>item.querySelector('summary')?.textContent==='Check the wall-energy prediction')!;
 assert.ok(answer);assert.equal(answer.hasAttribute('open'),false);
 const values=[...answer.querySelectorAll<HTMLTableRowElement>('tbody tr')].map(row=>Number.parseFloat(row.cells[1]!.textContent!));
 const mass=7*1.66053906892e-27,flux=1e20,gasSpeed=1000,wallSpeed=500;
 const expected=[.5*mass*flux*(gasSpeed**2-wallSpeed**2),wallSpeed*mass*flux*(gasSpeed-wallSpeed),.5*mass*flux*(gasSpeed-wallSpeed)**2];
 values.forEach((value,i)=>assert.ok(Math.abs(value-expected[i]!)<5e-6));
 assert.ok(Math.abs(values[0]!-values[1]!-values[2]!)<1e-5);
 for(const phrase of ['Use density next to the wall','not establish that the separator has a Maxwellian',
  'wall inventory changes','not yet coupled to that model or the live thermal controls'])assert.ok(doc.body.textContent?.includes(phrase));
 for(const evidence of ['graduate-wall-moments-20261130','graduate-surface-thermal-20261130','graduate-lithium-surface-data-20261129']){
  assert.ok(doc.querySelector(`a[href*="${evidence}"]`));
 }
});
