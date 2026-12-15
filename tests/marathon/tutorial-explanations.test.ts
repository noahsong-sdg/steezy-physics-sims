import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=(part:string)=>readFileSync(`docs/UNDERSTANDING-MASS-SPINNER-${part}.md`,'utf8');

test('authored collection examples retain both purity and recovery denominators',()=>{
 const text=read('04');
 const total=Number(/vessel contains (\d+) light atoms/.exec(text)![1]);
 const samples=[...text.matchAll(/sample with (\d+) light and (\d+) heavy atoms has (\d+)% purity (?:and|but only) (\d+)% recovery/g)];
 assert.equal(samples.length,2);
 for(const [,lightText,heavyText,purityText,recoveryText] of samples){
  const [light,heavy,purity,recovery]=[lightText,heavyText,purityText,recoveryText].map(Number);
  assert.equal(light/(light+heavy)*100,purity);
  assert.equal(light/total*100,recovery);
 }
});

test('authored plant inventory example retains its computed ratio',()=>{
 const ratio=/inventory ratio is therefore (\d+)\/(\d+), about (\d+\.\d+)/.exec(read('05'))!;
 assert.ok(Math.abs(Number(ratio[1])/Number(ratio[2])-Number(ratio[3]))<.005);
});

test('authored equal-volume separation counts preserve ratios and local percentages',()=>{
 const source=read('02');
 const cells=(label:string)=>new RegExp(`^\\| ${label} \\|([^\\n]+)`,'m').exec(source)![1].split('|').map(value=>value.trim()).filter(Boolean);
 const light=cells('Light atoms').map(Number),heavy=cells('Heavy atoms').map(Number);
 assert.deepEqual(light,[10,20]);assert.deepEqual(heavy,[90,360]);
 const ratios=heavy.map((count,i)=>count/light[i]!);
 assert.deepEqual(ratios,[9,18]);assert.equal(ratios[1]!/ratios[0]!,2);
 for(let i=0;i<2;i++){
  assert.equal(Number(cells('Heavy atoms per light atom')[i].split('=')[1]),ratios[i]);
  const percent=Number(cells('Light percentage')[i].split(/=|≈/)[1].replace('%',''));
  assert.ok(Math.abs(percent-100*light[i]/(light[i]+heavy[i]))<.05);
 }
});

test('authored composition groups retain equal inventory and correctly normalized percentages',()=>{
 const source=read('02');
 for(const label of ['Feed before separation','Small region after separation']){
  const cells=new RegExp(`^\\| ${label} \\|([^\\n]+)`,'m').exec(source)![1].split('|').map(value=>value.trim()).filter(Boolean);
  const [light,heavy]=cells.slice(0,2).map(value=>Number(value.replaceAll(',','')));
  assert.equal(light+heavy,10_000);assert.equal(light/(light+heavy)*100,Number(cells[2].replace('%','')));
 }
});
