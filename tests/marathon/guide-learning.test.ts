import test from 'node:test';
import assert from 'node:assert/strict';
import {setupGuideReader} from '../../src/studies/marathon/course/guide-reader.js';

for(const pathname of ['/learn','/learn.html'])test(`old library fragments retain their destination at ${pathname}`,()=>{
 for(const hash of ['#project-route','#project-practice','#tutorials']){
  const redirects:string[]=[];
  const win={location:{pathname,hash,replace:(url:string)=>redirects.push(url)}} as unknown as Parameters<typeof setupGuideReader>[0];
  setupGuideReader(win);
  assert.deepEqual(redirects,[`/studies.html${hash}`]);
 }
});
