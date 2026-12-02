import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const html=readFileSync('archive/retired-web-assets/legacy-index.html','utf8');

test('the machine selector replaces the global playground menus',()=>{
 const nav=html.match(/<nav class="level-navigation"[^>]*>([\s\S]*?)<\/nav>/)!;
 assert.match(nav[0],/aria-label="Select a machine"/);
 assert.equal(nav[1],'');
 assert.doesNotMatch(html,/advanced-simulators|show-reactor|data-level="[134]"/);
 for(const text of ['Rotating ions & collection','Beam, target & neutron output','02 / BEAM–TARGET PLAYGROUND',
  'level-description','level-boundary','learning-path-heading','level-introduction'])assert.ok(!html.includes(text),text);
 assert.equal([...html.matchAll(/<h1\b/g)].length,1);
 assert.match(html,/<h1 id="level-title" class="visually-hidden">/);
 assert.ok(!html.match(/<div class="level-actions">[\s\S]*?<\/div>/)![0].includes('level-title'),
  'page heading must remain outside the share action hidden in advanced playgrounds');
});

test('scientific limits remain available while active errors and diagnostics stay outside disclosures',()=>{
 const sourceInfo=html.match(/<details class="fusion-model-notes model-info">([\s\S]*?)<\/details>/)![1];
 assert.match(sourceInfo,/^<summary>Model info<\/summary>/);
 assert.ok(sourceInfo.includes('not a calibrated Marathon machine'));
 assert.ok(sourceInfo.includes('Neither gives a measured LiT energy scan'));
 assert.ok(sourceInfo.includes('Surface regeneration and fuel recycling do not produce replacement tritium'));
 assert.ok(sourceInfo.includes('https://www.marathonfusion.com/beam-driven-fusion/'));
 const statuses=new Set(['fusion-status','plot-status','model-validity','run-status','replay-status','share-status']);
 let depth=0;
 for(const tag of html.matchAll(/<\/?[a-z][^>]*>/gi)){
  if(/^<details\b/.test(tag[0]))depth++;
  if(/^<\/details>/.test(tag[0]))depth--;
  const id=tag[0].match(/\bid="([^"]+)"/)?.[1];
  if(id&&statuses.has(id)){assert.equal(depth,0,id+' must remain visible when populated');statuses.delete(id);}
  assert.ok(depth>=0,'unbalanced disclosure');
 }
 assert.equal(depth,0);assert.equal(statuses.size,0);
});

test('original controls keep their units, ranges and unique integration mounts',()=>{
 for(const [id,min,max,step]of [['field','0.04','0.25','0.01'],['voltage','0','800','20'],
  ['energy','0','20','0.5'],['play-mass-b','20','200','1']]){
  const input=html.match(new RegExp(`<input id="${id}"[^>]+>`))![0];
  for(const [name,value]of Object.entries({min,max,step}))assert.ok(input.includes(`${name}="${value}"`),id+' '+name);
  assert.ok(html.includes(`for="${id}"`));
 }
 const ids=[...html.matchAll(/\bid="([^"]+)"/g)].map(match=>match[1]);
 assert.equal(ids.length,new Set(ids).size,'no duplicate mount or control IDs');
 for(const id of ['experiment-label','experiment-title','experiment-subtitle','system-scope','equilibrium-caption',
  'fusion-apparatus','fusion-inspector','fusion-controls','fusion-readouts','target-exposure','target-loading',
  'replay-plots','separator-inspector'])assert.ok(ids.includes(id),id);
});
