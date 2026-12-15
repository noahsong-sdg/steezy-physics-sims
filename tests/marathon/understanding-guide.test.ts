import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import {dirname,resolve} from 'node:path';
import {guideActions} from '../../src/studies/marathon/course/guide-topics.js';
const path='docs/UNDERSTANDING-MASS-SPINNER-02.md';
const source=readFileSync(path,'utf8');

test('guide source links resolve to local evidence or declared simulator actions',()=>{
 for(const [,href]of source.matchAll(/\[[^\]]+\]\(([^\s)]+)\)/g)){
  if(/^[a-z][a-z\d+.-]*:/i.test(href)||href.startsWith('#'))continue;
  if(href.startsWith('/?')){
   const url=new URL(href,'https://example.org');
   assert.equal(url.searchParams.get('level'),'2');
   assert.ok(guideActions.has(url.searchParams.get('try')!),`unknown simulator action: ${href}`);
  }else if(href.startsWith('/learn'))assert.equal(href,'/learn.html');
  else assert.ok(existsSync(resolve(dirname(path),decodeURIComponent(href.split('#')[0]))),`missing guide target: ${href}`);
 }
});
