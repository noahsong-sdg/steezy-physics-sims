import test from 'node:test';
import assert from 'node:assert/strict';
import {partitionTests} from '../../scripts/browser-partitions.mjs';

const report=(titles:string[])=>({suites:[{title:'flow.spec.ts',file:'flow.spec.ts',specs:titles.map(title=>({title,file:'flow.spec.ts',tests:[{projectName:'desktop'},{projectName:'phone'}]}))}]});
const key=(title:string,project='desktop')=>`[${project}] › flow.spec.ts › ${title}`;

test('duration partitions balance heavy tests while retaining every layout exactly once',()=>{
 const input=report(['heavy','light','new']);
 const partitions=partitionTests(input,{[key('heavy')]:100,[key('heavy','phone')]:100,[key('light')]:1,[key('light','phone')]:1},2);
 assert.deepEqual(partitions.map(p=>p.seconds),[131,131]);
 const actual=partitions.flatMap(p=>p.tests);assert.equal(actual.length,6);assert.equal(new Set(actual).size,6);
 for(const title of ['heavy','light','new'])for(const project of ['desktop','phone'])assert.ok(actual.includes(key(title,project)));
 assert.deepEqual(partitionTests(input,{},2),partitionTests(input,{},2),'missing history gives a deterministic complete plan');
});

test('stale timing entries cannot reintroduce removed tests or omit new tests',()=>{
 const partitions=partitionTests(report(['new']),{[key('deleted')]:999},2);
 assert.deepEqual(partitions.flatMap(p=>p.tests).sort(),[key('new'),key('new','phone')].sort());
});

test('discovery errors, duplicate identities and invalid partition counts fail closed',()=>{
 assert.throws(()=>partitionTests({...report(['a']),errors:[{message:'syntax error'}]}, {},2));
 assert.throws(()=>partitionTests(report(['a','a']),{},2));
 assert.throws(()=>partitionTests(report(['a']),{},0));
 assert.throws(()=>partitionTests(report(['a']),{},3));
 assert.throws(()=>partitionTests(report(['a']),{[key('a')]:-1},2));
});
