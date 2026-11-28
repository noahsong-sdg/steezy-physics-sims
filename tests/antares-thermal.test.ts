import test from 'node:test';
import assert from 'node:assert/strict';
import {thermalCase} from '../src/antares-thermal.js';
import {JSDOM} from 'jsdom';
import {mountThermalLesson} from '../src/antares-thermal-ui.js';
const close=(a:number,b:number)=>assert.ok(Math.abs(a-b)<1e-8,`${a} differs from ${b}`);
test('slab calculation recovers independent numeric values and temperature limit',()=>{
 const r=thermalCase(50,800);
 close(r.dropK,100);close(r.fuelK,900);close(r.marginK,200);
 close(r.workBoundW,31_250);close(r.rejectedMinimumW,18_750);
 close(thermalCase(50,1000).marginK,0);assert.ok(thermalCase(50,1100).marginK<0);
});
test('temperature trades work against margin; conductivity affects only the slab',()=>{
 const low=thermalCase(20,700),hot=thermalCase(20,900),conductive=thermalCase(40,700);
 assert.ok(hot.workBoundW>low.workBoundW);close(hot.marginK-low.marginK,-200);
 close(conductive.dropK,low.dropK/2);close(conductive.workBoundW,low.workBoundW);
 close(conductive.rejectedMinimumW,low.rejectedMinimumW);
});
test('every domain corner conserves energy and respects heat-engine bounds',()=>{
 for(const k of [10,100])for(const hot of [500,1100]){
  const r=thermalCase(k,hot);close(r.workBoundW+r.rejectedMinimumW,50_000);
  assert.ok(r.workBoundW>0&&r.workBoundW<50_000);assert.ok(r.rejectedMinimumW>0);
 }
 for(const k of [NaN,Infinity,9,101])assert.throws(()=>thermalCase(k,800),RangeError);
 for(const hot of [NaN,Infinity,499,1101])assert.throws(()=>thermalCase(50,hot),RangeError);
});
test('lesson controls update the energy path and explain both learning questions',()=>{
 const dom=new JSDOM('<main></main>'),previous=globalThis.document;
 globalThis.document=dom.window.document;
 try{
  const host=document.querySelector('main')!;mountThermalLesson(host);
  const hot=host.querySelector<HTMLInputElement>('#thermal-hot')!;
  hot.value='1100';hot.dispatchEvent(new dom.window.Event('input'));
  assert.match(host.querySelector('#thermal-result')!.textContent!,/illustrative limit exceeded/);
  assert.match(host.querySelector('#thermal-fuel-svg')!.textContent!,/1200/);
  for(const [id,value,feedback] of [['thermal-predict','both','thermal-feedback'],['thermal-transfer','drop','thermal-transfer-feedback']]){
   const select=host.querySelector<HTMLSelectElement>(`#${id}`)!;
   select.value=value;select.dispatchEvent(new dom.window.Event('change'));
   assert.match(host.querySelector(`#${feedback}`)!.textContent!,/Correct/);
  }
 }finally{globalThis.document=previous;dom.window.close();}
});
