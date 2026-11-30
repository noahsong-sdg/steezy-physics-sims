import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {JSDOM} from 'jsdom';
import {understandingPage} from '../scripts/understanding-page.mjs';
import {numberedTutorials} from '../src/guide-topics.js';

test('radiation lesson keeps escape, accounting and convergence distinct',t=>{
 const source=readFileSync('docs/UNDERSTANDING-MASS-SPINNER-03.md','utf8');
 const dom=new JSDOM(understandingPage(source,'0a7006b99aea661bd954031c2c7cc88877ea8443',numberedTutorials.find(p=>p.number==='03')!));
 t.after(()=>dom.window.close());
 const doc=dom.window.document;
 const answer=[...doc.querySelectorAll('details')].find(d=>d.querySelector('summary')?.textContent==='Check the radiation answers');
 assert.ok(answer);
 assert.equal(answer.open,false);
 assert.match(answer.textContent!,/Later emission and collisional destruction compete/);
 assert.match(answer.textContent!,/1.853% change fails the 0.1% limit/);
 assert.match(answer.textContent!,/= 0.56/);
 assert.ok(source.indexOf('Predict before reading the radiation answers')<source.indexOf('Check the radiation answers'));
 assert.match(doc.body.textContent!,/not watts from the rotor/);
 const link=[...doc.querySelectorAll('a')].find(a=>a.textContent==='surface-grid assessment');
 assert.ok(link?.getAttribute('href')?.includes('graduate-two-level-mesh-20261130'));
});
