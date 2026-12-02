import test from 'node:test';
import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
import {setupDecayNetwork} from '../src/apps/marathon/beam/decay-network-ui.js';
import {setupNeutronTransport} from '../src/apps/marathon/beam/neutron-transport-ui.js';
test('irradiation controls update live inventory, handle beam off and clear invalid results',t=>{
 const dom=new JSDOM('<main></main>'),previous=globalThis.document;Object.assign(globalThis,{document:dom.window.document});
 t.after(()=>{Object.assign(globalThis,{document:previous});dom.window.close();});
 const host=dom.window.document.querySelector('main')!,ui=setupDecayNetwork(host),initial=ui.read()!;
 assert.ok(host.querySelectorAll('svg').length>=1);assert.ok(initial.rows.at(-1).populations[2]>0);
 const beam=host.querySelector<HTMLInputElement>('#decay-beam')!;beam.value='0';beam.dispatchEvent(new dom.window.Event('input'));
 assert.equal(ui.read()!.rows.at(-1).populations.reduce((s:number,x:number)=>s+x,0),0);assert.doesNotMatch(host.innerHTML,/NaN|Infinity/);
 const parent=host.querySelector<HTMLInputElement>('#decay-parent')!;parent.type='number';parent.value='0';parent.dispatchEvent(new dom.window.Event('input'));
 assert.equal(ui.read(),null);assert.equal(host.querySelectorAll('svg').length,0);
});
test('pending neutron source retains completed snapshot and disables stale export',t=>{
 const dom=new JSDOM('<main></main>'),previous=globalThis.document;Object.assign(globalThis,{document:dom.window.document});
 t.after(()=>{Object.assign(globalThis,{document:previous});dom.window.close();});
 const host=dom.window.document.querySelector('main')!,ui=setupNeutronTransport(host);ui.update({sourceRateS:2e10,sourceEnergyMeV:14.1});const accepted=ui.read();
 ui.setPending(true);assert.equal(ui.read(),accepted);assert.ok(host.querySelector<HTMLButtonElement>('button')!.disabled);assert.match(host.textContent!,/display shows the last completed source state/);
 ui.setPending(false);assert.equal(host.querySelector<HTMLButtonElement>('button')!.disabled,false);ui.update(null);assert.equal(ui.read(),null);assert.ok(host.querySelector<HTMLButtonElement>('button')!.disabled);
});
