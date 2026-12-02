import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {JSDOM} from 'jsdom';
import {createFuelComparisonTools} from '../src/apps/marathon/centrifuge/fuel-comparison-ui.js';
import {computeFuelOperatingMap} from '../src/apps/marathon/centrifuge/fuel-experiments.ts';
import {DEFAULT_FUEL_CENTRIFUGE,simulateFuelCentrifuge} from '../src/apps/marathon/centrifuge/fuel-centrifuge.ts';
import {DEFAULT_FUEL_THERMAL,simulateFuelOperation} from '../src/apps/marathon/centrifuge/fuel-operation.js';

const flush=async()=>{for(let i=0;i<8;i++)await Promise.resolve();};
const snapshot=(currentA=.03)=>({result:simulateFuelCentrifuge({...DEFAULT_FUEL_CENTRIFUGE,currentA}),producingCode:null});
function fixture(t:any){
 const dom=new JSDOM('<main></main>'),doc=dom.window.document,requests:any[]=[],applied:any[]=[],pins:any[]=[];
 const tools=createFuelComparisonTools({document:doc,host:doc.querySelector('main'),
  request:(record:any,signal:any)=>new Promise(resolve=>requests.push({record,signal,resolve})),
  onApply:(c:any)=>applied.push(c),onPin:(p:any)=>pins.push(p)});
 const buttons=()=>[...doc.querySelectorAll('button')] as HTMLButtonElement[];
 const change=(index:number,value:string)=>{const select=doc.querySelectorAll('select')[index];select.value=value;select.dispatchEvent(new dom.window.Event('change'));};
 t.after(()=>{tools.dispose();dom.window.close();});
 return {tools,doc,requests,applied,pins,buttons,change};
}

test('comparison pin retains accepted data after later accepts and clear releases its ownership',t=>{
 const f=fixture(t);assert.equal(f.buttons()[0].disabled,true);
 f.tools.accept(snapshot(.02));f.buttons()[0].click();assert.equal(f.pins.length,1);
 assert.equal(f.tools.pinned!.config.currentA,.02);assert.ok(Object.isFrozen(f.tools.pinned!.config));
 f.tools.accept(snapshot(.05));assert.equal(f.tools.pinned!.config.currentA,.02);
 assert.match(f.doc.querySelector('output')!.textContent!,/0\.02 A/);
 f.buttons()[1].click();assert.equal(f.tools.pinned,null);assert.equal(f.doc.querySelector('output')!.textContent,'');
});

test('comparison explains accepted changes, keeps A immutable and hides pending or cleared input differences',t=>{
 const f=fixture(t),reading=f.doc.querySelector<HTMLOutputElement>('.fuel-comparison-inputs')!;
 assert.equal(reading.hidden,true);
 f.tools.accept(snapshot(.02));assert.equal(reading.hidden,true);f.buttons()[0].click();
 assert.equal(reading.hidden,false);assert.match(reading.textContent!,/Same accepted base inputs/);
 assert.match(reading.textContent!,/Drive and thermal histories are not available/);
 f.tools.accept(snapshot(.05));assert.match(reading.textContent!,/Initial discharge current: 0\.02 A → 0\.05 A/);
 assert.equal(f.tools.pinned!.config.currentA,.02);
 f.tools.accept(null);assert.equal(reading.hidden,true);assert.equal(reading.textContent,'');
 assert.equal(f.buttons()[0].disabled,true);
 f.tools.accept(snapshot(.02));assert.match(reading.textContent!,/Same accepted base inputs/);
 f.buttons()[1].click();assert.equal(reading.hidden,true);assert.equal(reading.textContent,'');
});

test('comparison identifies changed feed, collection cut and physical dimensions rather than implying equivalent samples',t=>{
 const f=fixture(t);f.tools.accept(snapshot());f.buttons()[0].click();
 f.tools.accept({result:simulateFuelCentrifuge({...DEFAULT_FUEL_CENTRIFUGE,pair:'dt',radiusM:.2,lengthM:1,cutFraction:.4})});
 const reading=f.doc.querySelector('.fuel-comparison-inputs')!.textContent!;
 assert.match(reading,/Feed: ⁶Li \/ ⁷Li → D \/ T/);
 assert.match(reading,/Vessel radius: 0\.12 m → 0\.2 m/);
 assert.match(reading,/Vessel length: 0\.8 m → 1 m/);
 assert.match(reading,/Collection radius \/ a: 0\.65 → 0\.4/);
 assert.match(f.doc.querySelector('.fuel-comparison-delta')!.textContent!,/Inventory cuts\/species differ/);
});

test('comparison reports accepted thermal and current-history edits even when initial base inputs match',t=>{
 const f=fixture(t),rotor=simulateFuelCentrifuge({...DEFAULT_FUEL_CENTRIFUGE,durationS:.001});
 const a={result:{...rotor,transport:simulateFuelOperation(rotor,{schemaVersion:1,events:[],thermal:DEFAULT_FUEL_THERMAL},{cells:4,steps:4})}};
 f.tools.accept(a);f.buttons()[0].click();
 assert.equal(f.doc.querySelector('.fuel-comparison-inputs')!.textContent,'Same accepted base inputs.');
 const b={result:{...rotor,transport:simulateFuelOperation(rotor,{schemaVersion:1,events:[{timeS:.0005,currentA:0}],thermal:{...DEFAULT_FUEL_THERMAL,enabled:true,coolantK:550}},{cells:4,steps:4})}};
 assert.doesNotMatch(b.result.transport.assumptions.join(' '),/Isothermal independent/,'A thermal run must not claim an external fixed-temperature bath.');
 f.tools.accept(b);const reading=f.doc.querySelector('.fuel-comparison-inputs')!.textContent!;
 assert.match(reading,/The current-switch history changed/);assert.match(reading,/Temperature evolution: off → on/);
 assert.match(reading,/Coolant temperature: 500 K → 550 K/);
 assert.doesNotMatch(reading,/Same accepted base inputs|unavailable/);
 f.buttons()[0].click();const equivalent=structuredClone(b);
 equivalent.result.transport.operation!.events=[{currentA:0,timeS:.0005}];f.tools.accept(equivalent);
 assert.equal(f.doc.querySelector('.fuel-comparison-inputs')!.textContent,'Same accepted base inputs.');
});
