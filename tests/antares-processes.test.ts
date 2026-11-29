import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { ANTARES_COMPONENTS, lessonValue } from '../src/antares-lessons.js';
import { ANTARES_PROCESSES } from '../src/antares-processes.js';
import { mountProcessLesson } from '../src/antares-processes-ui.js';
test('every component has two valid comparison cases and three process stages',()=>{
 for(const component of ANTARES_COMPONENTS){
  const process=ANTARES_PROCESSES[component.id];
  assert.equal(process.steps.length,3);
  assert.equal(process.path.length,3);
  assert.notEqual(lessonValue(component.id,process.cases[0]),lessonValue(component.id,process.cases[1]));
  for(const value of process.cases)assert.ok(value>=component.min&&value<=component.max);
 }
 assert.equal(ANTARES_PROCESSES.power.path[0],'Electrical power from the generator');
 assert.equal(lessonValue('core',25)/lessonValue('core',100),4);
 assert.equal(lessonValue('pipes',1000)/lessonValue('pipes',250),4);
 assert.equal(lessonValue('exchanger',.010)/lessonValue('exchanger',.002),5);
});
test('case buttons change the real control through the parent callback and report that model output',()=>{
 const dom=new JSDOM('<main></main>');
 const host=dom.window.document.querySelector('main')!;
 const calls:number[]=[];
 const tutorial=mountProcessLesson(host,value=>calls.push(value));
 tutorial.select('pipes');
 host.querySelector<HTMLButtonElement>('[data-process-case="1"]')!.click();
 assert.deepEqual(calls,[1000]);
 assert.match(host.querySelector('output')!.textContent!,/Vapor flow \/ mg\/s: 250/);
 tutorial.update(500);
 assert.match(host.querySelector('output')!.textContent!,/Vapor flow \/ mg\/s: 125/);
 assert.deepEqual(calls,[1000]);
});
test('component changes reset progressive teaching and cannot leave the previous component case active',()=>{
 const dom=new JSDOM('<main></main>');
 const host=dom.window.document.querySelector('main')!;
 const calls:number[]=[];
 const tutorial=mountProcessLesson(host,value=>calls.push(value));
 host.querySelector<HTMLButtonElement>('[data-process-step="2"]')!.click();
 assert.equal(dom.window.document.activeElement?.getAttribute('data-process-step'),'2');
 assert.match(host.querySelector('[data-process-reading]')!.textContent!,/uniform slab/);
 tutorial.select('drums',1);
 assert.equal(host.querySelector('[data-process-step="0"]')!.getAttribute('aria-pressed'),'true');
 assert.match(host.querySelector('[data-process-reading]')!.textContent!,/multiplication factor/);
 host.querySelector<HTMLButtonElement>('[data-process-case="0"]')!.click();
 assert.deepEqual(calls,[.995]);
 assert.throws(()=>tutorial.update(5),RangeError);
});
