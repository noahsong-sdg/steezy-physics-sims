import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {resolve} from 'node:path';
import {numberedTutorials} from '../../src/studies/marathon/course/guide-topics.js';
import {understandingPage} from '../../src/studies/marathon/course/readers/understanding-page.mjs';

const revision='8cab091a3458a050142049f9227238d18e51b53d';
test('tutorial sources and release-pinned implementation links resolve',()=>{
 assert.deepEqual(numberedTutorials.map(part=>part.number),['03','04','05','06','07']);
 for(const tutorial of numberedTutorials){
  const source=readFileSync(`docs/UNDERSTANDING-MASS-SPINNER-${tutorial.number}.md`,'utf8');
  const html=understandingPage(source,revision,tutorial);
  for(const [,href]of html.matchAll(/href="([^"]*github\.com[^" ]*)"/g)){
   const path=new URL(href!).pathname.split(`/blob/${revision}/`)[1];
   assert.ok(path,'source links use the producing revision');assert.ok(existsSync(path),`missing source target: ${path}`);
  }
  for(const [,href]of source.matchAll(/\]\(([^)]+)\)/g))
   if(!href!.startsWith('/')&&!href!.startsWith('https:'))assert.ok(existsSync(resolve('docs',href!.split('#')[0]!)),`missing local target: ${href}`);
 }
});

test('published collection samples preserve cylindrical inventory and analytic isotope integrals',()=>{
 const tutorial=numberedTutorials.find(part=>part.number==='04')!;
 const html=understandingPage(readFileSync('docs/UNDERSTANDING-MASS-SPINNER-04.md','utf8'),revision,tutorial);
 const encoded=/data-cut-values='([^']+)'/.exec(html);
 assert.ok(encoded,'the reader publishes its calculated collection data');
 const samples=JSON.parse(encoded[1]!) as [number,number,number|null,number][];
 assert.equal(samples.length,101);assert.deepEqual(samples[0],[0,0,null,0]);assert.deepEqual(samples[100],[50,50,.5,1]);
 const beta=[20,40].map(m=>m*1.66053906892e-27*1000**2/(2*1.380649e-23*500));
 for(const [index,[light,heavy,purity,recovery]]of samples.entries()){
  const radius=index/100,expected=beta.map(b=>Math.expm1(b*radius*radius)/Math.expm1(b));
  assert.ok(Math.abs(light-50*expected[0]!)<1e-12);assert.ok(Math.abs(heavy-50*expected[1]!)<1e-12);
  assert.ok(Math.abs(recovery-expected[0]!)<1e-14);
  if(index>0){assert.ok(Math.abs(purity!-light/(light+heavy))<1e-14);assert.ok(recovery>=samples[index-1]![3]);}
 }
});
