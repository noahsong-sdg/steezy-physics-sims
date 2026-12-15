import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

test('authored separation example uses fourth-power speed and square-root temperature scaling',()=>{
 const source=readFileSync('docs/UNDERSTANDING-MASS-SPINNER-02.md','utf8');
 const fast=/Starting from α = ([\d.]+), the new factor is 1\.20⁴ ≈ ([\d.]+)\./.exec(source)!;
 const warm=/Starting from α = ([\d.]+), the new factor is √1\.20 ≈ ([\d.]+)\./.exec(source)!;
 assert.ok(Math.abs(Number(fast[2])-Number(fast[1])**4)<.0005);
 assert.ok(Math.abs(Number(warm[2])-Math.sqrt(Number(warm[1])))<.0005);
});

test('reader build keeps local handoffs, legacy anchors and simulator lesson context resolvable',async()=>{
 const {startPage}=await import('../../src/studies/marathon/course/readers/start-page.mjs');
 const {documentationPage}=await import('../../src/studies/marathon/course/readers/documentation-page.mjs');
 const {understandingPage}=await import('../../src/studies/marathon/course/readers/understanding-page.mjs');
 const {numberedTutorials}=await import('../../src/studies/marathon/course/guide-topics.js');
 const revision='a'.repeat(40),read=(number:string)=>readFileSync(`docs/UNDERSTANDING-MASS-SPINNER-${number}.md`,'utf8');
 const pages=new Map<string,string>([
  ['/start.html',startPage()],['/guide.html',understandingPage(read('02'),revision)],['/learn.html',documentationPage()],
  ...numberedTutorials.map(part=>[`/tutorial-${part.number}.html`,understandingPage(read(part.number),revision,part)] as const),
 ]);
 const ids=new Map<string,Set<string>>([...pages].map(([path,html])=>[path,new Set([...html.matchAll(/\bid="([^"]+)"/g)].map(match=>match[1]))] as const));
 for(const [path,html]of pages)for(const [,attributes]of html.matchAll(/<a\s+([^>]+)>/g)){
  const href=/\bhref="([^"]+)"/.exec(attributes)?.[1];if(!href)continue;
  const url=new URL(href.replaceAll('&amp;','&'),'https://example.org'+path);
  if(url.origin!=='https://example.org')continue;
  if(ids.has(url.pathname)&&url.hash)assert.ok(ids.get(url.pathname)!.has(url.hash.slice(1)),`${path} → ${url.pathname}${url.hash}`);
  const action=/\bdata-guide-action="([^"]+)"/.exec(attributes)?.[1];
  if(action){
   assert.equal(url.searchParams.get('try'),action);
   const lesson=new URL(url.searchParams.get('lesson')!,'https://example.org');
   assert.equal(lesson.pathname,path);assert.ok(ids.get(path)!.has(lesson.hash.slice(1)));
  }
 }
 for(const id of ['energy','collection','limits','views','path'])assert.ok(ids.get('/guide.html')!.has(id),`legacy anchor: ${id}`);
});
