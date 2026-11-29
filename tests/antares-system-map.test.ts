import test from 'node:test';
import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
import {mountSystemMap,SYSTEM_MAP_STAGES} from '../src/antares-system-map.js';
import type {AntaresComponentId} from '../src/antares-lessons.js';

test('system stages select real components and the experiment action uses the current selection',t=>{
 const dom=new JSDOM('<main></main>');t.after(()=>dom.window.close());const doc=dom.window.document;
 const selected:AntaresComponentId[]=[],opened:AntaresComponentId[]=[];
 const map=mountSystemMap(doc.querySelector('main')!,id=>selected.push(id),id=>opened.push(id));
 for(const stage of SYSTEM_MAP_STAGES){doc.querySelector<HTMLButtonElement>(`[data-system-stage="${stage.id}"]`)!.click();assert.equal(selected.at(-1),stage.id);assert.equal(doc.querySelector('[aria-pressed="true"]')!.getAttribute('data-system-stage'),stage.id);}
 doc.querySelector<HTMLButtonElement>('#system-open-experiment')!.click();assert.deepEqual(opened,['power']);
 map.update('pipes');doc.querySelector<HTMLButtonElement>('#system-open-experiment')!.click();assert.deepEqual(opened,['power','pipes']);
 assert.match(doc.querySelector('#system-boundary')!.textContent!,/Sodium and nitrogen do not mix/);
 map.update('drums');assert.match(doc.querySelector('#system-stage-title')!.textContent!,/neutron/);assert.equal(doc.querySelector('[data-system-stage][aria-pressed="true"]'),null);
});

test('the map retains a closed gas return, separate recuperator passages, and work and heat branches',t=>{
 const dom=new JSDOM('<main></main>');t.after(()=>dom.window.close());const doc=dom.window.document;
 const map=mountSystemMap(doc.querySelector('main')!,()=>{});map.update('cycle');
 for(const name of ['return','gas-in','gas-hot','gas-return','gas-cold','work','reject','recovery'])assert.ok(doc.querySelector(`[data-system-route="${name}"].is-active`),name);
 assert.equal(doc.querySelectorAll('[data-system-route="source"][marker-end]').length,2);
 assert.ok(doc.querySelector('[data-system-region="cold"]'));assert.ok(doc.querySelector('[data-system-region="hot"]'));
 assert.match(doc.querySelector('#system-choice')!.textContent!,/first stream is hotter.*do not mix/);
 map.update('power');assert.ok(doc.querySelector('[data-system-route="auxiliary"].is-active'));assert.ok(doc.querySelector('[data-system-route="loss"].is-active'));
 assert.match(doc.querySelector('#system-boundary')!.textContent!,/Net electricity.*after plant use/);
 assert.match(doc.body.textContent!,/No cycle efficiency.*net plant output is calculated/);assert.match(doc.body.textContent!,/not startup instructions/);
 assert.equal(doc.querySelectorAll('input,output,[data-system-result]').length,0);assert.equal(doc.querySelector<HTMLButtonElement>('#system-open-experiment')!.hidden,true);
 assert.ok(doc.querySelector('.system-map-graphic[tabindex="0"]'));
});
