import test from 'node:test';
import assert from 'node:assert/strict';
import {globSync,mkdtempSync,mkdirSync,readFileSync,rmSync,symlinkSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {partitionUnitFiles} from '../scripts/unit-partitions.mjs';

test('heavy files are balanced deterministically without changing process-level membership',()=>{
 const files=['tests/a.test.ts','tests/b.test.ts','tests/c.test.ts','tests/new.test.ts'];
 const seconds={'tests/a.test.ts':10,'tests/b.test.ts':8,'tests/c.test.ts':2};
 const partitions=partitionUnitFiles(files,seconds,2);
 assert.deepEqual(partitions.map(p=>p.seconds),[11,10]);
 assert.deepEqual(partitionUnitFiles([...files].reverse(),seconds,2),partitions);
 assert.deepEqual(partitions.flatMap(p=>p.files).sort(),[...files].sort());
});

test('new files are included and stale history cannot restore retired files',()=>{
 const files=['tests/new.test.ts','tests/current.test.ts'];
 const partitions=partitionUnitFiles(files,{'tests/retired.test.ts':999},2);
 assert.deepEqual(partitions.flatMap(p=>p.files).sort(),[...files].sort());
 assert.deepEqual(partitions.map(p=>p.seconds),[1,1]);
});

test('zero-duration measurements still leave every runner an explicit nonempty file list',()=>{
 const files=['tests/a.test.ts','tests/b.test.ts'];
 const partitions=partitionUnitFiles(files,Object.fromEntries(files.map(file=>[file,0])),2);
 assert.deepEqual(partitions.map(p=>p.files.length),[1,1]);
});

test('every current top-level unit test is assigned exactly once',()=>{
 const files=globSync('tests/*.test.ts');
 const history=JSON.parse(readFileSync('ci/unit-durations.json','utf8'));
 const actual=partitionUnitFiles(files,history.seconds,4).flatMap(p=>p.files);
 assert.equal(new Set(actual).size,files.length);
 assert.deepEqual(actual.sort(),files.sort());
});

test('the original glob excludes hidden sidecars and retains symlinked tests',t=>{
 const directory=mkdtempSync(join(tmpdir(),'unit-inventory-'));
 t.after(()=>rmSync(directory,{recursive:true,force:true}));
 mkdirSync(join(directory,'tests'));
 for(const name of ['visible.test.ts','._sidecar.test.ts'])writeFileSync(join(directory,'tests',name),'');
 symlinkSync('visible.test.ts',join(directory,'tests','linked.test.ts'));
 const files=globSync('tests/*.test.ts',{cwd:directory});
 assert.deepEqual(files.sort(),['tests/linked.test.ts','tests/visible.test.ts']);
 assert.deepEqual(partitionUnitFiles(files,{},2).flatMap(p=>p.files).sort(),files);
});

test('duplicate inventory, invalid counts and invalid current weights fail closed',()=>{
 const files=['tests/a.test.ts','tests/b.test.ts'];
 assert.throws(()=>partitionUnitFiles([files[0],files[0]],{},2),/Duplicate/);
 for(const count of [0,-1,1.5,3,NaN])assert.throws(()=>partitionUnitFiles(files,{},count));
 for(const seconds of [-1,NaN,Infinity])assert.throws(()=>partitionUnitFiles(files,{[files[0]]:seconds},2),/Invalid historical/);
});
