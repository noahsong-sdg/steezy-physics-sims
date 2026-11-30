import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {JSDOM} from 'jsdom';
import {understandingPage} from '../scripts/understanding-page.mjs';
import {numberedTutorials} from '../src/guide-topics.js';

for (const lesson of [
 {number:'04',id:'process-study',heading:'Can a separator deliver useful product at acceptable power?',answer:'Check the process answer',prediction:'Predict before reading the process answer',equations:['process-product'],limits:['not a self-consistent discharge result','not establish independent learner mastery']},
 {number:'07',id:'operating-study',heading:'Which target uncertainty controls the operating conclusion?',answer:'Check the operating answer',prediction:'Predict before reading the operating answer',equations:['target-forcing-screen','activation-operating-study'],limits:['not a validated film','does not bound unmodeled activation products']},
]) {
 test(`tutorial ${lesson.number} includes the assessed process study in its contents`,t=>{
  const source=readFileSync(`docs/UNDERSTANDING-MASS-SPINNER-${lesson.number}.md`,'utf8');
  const config=numberedTutorials.find(item=>item.number===lesson.number)!;
  const dom=new JSDOM(understandingPage(source,'d677b5e9d8f62445ed5835fc3e12458c83db17c8',config));
  t.after(()=>dom.window.close());const doc=dom.window.document;
  const heading=doc.getElementById(lesson.id);
  assert.equal(heading?.textContent,lesson.heading);
  assert.ok(doc.querySelector(`.guide-contents a[href="#${lesson.id}"]`));
  const answer=[...doc.querySelectorAll('details')].find(d=>d.querySelector('summary')?.textContent===lesson.answer)!;
  assert.ok(answer);assert.equal(answer.open,false);
  assert.ok(source.indexOf(lesson.prediction)<source.indexOf(lesson.answer));
  for (const limit of lesson.limits) assert.ok(doc.body.textContent?.includes(limit));
  for (const equation of lesson.equations) assert.ok(doc.querySelector(`[data-equation-plot="${equation}"]`));
  assert.equal(doc.querySelectorAll('.katex-error').length,0);
  assert.ok([...doc.querySelectorAll('a')].some(a=>a.getAttribute('href')?.includes('graduate-process-studies-20261130')));
 });
}
