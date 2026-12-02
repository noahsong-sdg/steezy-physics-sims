import test from 'node:test';
import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
import {setupApparatus} from '../src/apps/marathon/view/apparatus-ui.js';
import {fusionComponents} from '../src/apps/marathon/view/component-catalog.ts';
import {createFuelComparisonTools} from '../src/apps/marathon/centrifuge/fuel-comparison-ui.js';
import {DEFAULT_FUEL_CENTRIFUGE,simulateFuelCentrifuge} from '../src/apps/marathon/centrifuge/fuel-centrifuge.ts';
import {simulateFuelTransport} from '../src/apps/marathon/centrifuge/fuel-transport.ts';

function comparison(t:any){
 const dom=new JSDOM('<main></main>'),doc=dom.window.document;
 const tools=createFuelComparisonTools({document:doc,host:doc.querySelector('main'),request:()=>{throw new Error('No map request expected.');}});
 t.after(()=>{tools.dispose();dom.window.close();});
 const pin=()=>doc.querySelector('button')!.click(),delta=()=>doc.querySelector('.fuel-comparison-delta') as HTMLOutputElement;
 return {doc,tools,pin,delta};
}
function experiment(currentA:number){
 const result=simulateFuelCentrifuge({...DEFAULT_FUEL_CENTRIFUGE,currentA});
 return {result:{...result,transport:simulateFuelTransport(result,{cells:16,steps:32})},producingCode:null,mode:'transport',timeS:0};
}

test('A/B difference follows the shared physical time and withholds stale in-flight state',t=>{
 const f=comparison(t),a=experiment(.01),b=experiment(.03);
 f.tools.accept(a);f.pin();f.tools.accept(b);
 assert.match(f.delta().textContent!,/Δ inner light 0 pp · Δ gas 0 m\/s · 0 s/);
 const timeS=b.result.config.durationS;f.tools.accept({...b,timeS});
 const sa=a.result.transport.snapshots.at(-1)!,sb=b.result.transport.snapshots.at(-1)!;
 const value=100*(sb.collection.innerLightPurity!-sa.collection.innerLightPurity!);
 const fmt=(v:number)=>`${v>0?'+':''}${v.toLocaleString(undefined,{maximumSignificantDigits:3})}`;
 assert.match(f.delta().textContent!,new RegExp(`Δ inner light ${fmt(value).replace(/[+.*]/g,'\\$&')} pp`));
 assert.equal(f.delta().hidden,false);assert.match(f.delta().title,/Same physical time/);
 f.tools.accept(null);assert.equal(f.delta().hidden,true);assert.equal(f.delta().textContent,'');
 assert.ok(f.tools.pinned,'pending input must not discard the accepted baseline');
 f.tools.accept({...b,timeS:0});assert.match(f.delta().textContent!,/Δ gas 0 m\/s/);
 (f.doc.querySelectorAll('button')[1] as HTMLButtonElement).click();assert.equal(f.delta().hidden,true);
});

test('comparison labels reference-only scope and rejects unlike cuts as a purity difference',t=>{
 const f=comparison(t),a=experiment(.01),b=experiment(.03);
 f.tools.accept(a);f.pin();
 f.tools.accept({...b,mode:'equilibrium'});assert.match(f.delta().textContent!,/final reference/);
 assert.match(f.delta().title,/Final equilibrium inventory with fixed uniform inertia/);
 f.tools.accept({...b,result:{...b.result,config:{...b.result.config,cutFraction:.9}}});
 assert.match(f.delta().textContent!,/Inventory cuts\/species differ/);assert.doesNotMatch(f.delta().textContent!,/Δ inner light/);
 const {transport,...legacy}=b.result;f.tools.accept({...b,result:legacy});
 assert.equal(f.delta().textContent,'The time-dependent comparison is not available');
});
