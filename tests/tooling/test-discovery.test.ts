import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdirSync,mkdtempSync,writeFileSync,rmSync,existsSync,readFileSync,symlinkSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {testFiles} from '../../scripts/test.mjs';
import {clean} from '../../scripts/clean.mjs';

test('test discovery retains pre-migration roots and every nested study without fixture scripts',t=>{
 const root=mkdtempSync(join(tmpdir(),'atom-test-discovery-'));
 t.after(()=>rmSync(root,{recursive:true,force:true}));
 const expected=['tests/legacy.test.ts','tests/antares/model.test.ts','tests/marathon/physics/conservation.test.ts','tests/platform/shell.test.ts','tests/new-study/deep/new-model.test.ts'];
 for(const name of [...expected,'tests/fixtures/worker.mjs','tests/fixtures/fixture.test.ts','tests/helpers/helper.test.ts','tests/types/contracts.test.ts','tests/tooling/helper.ts','tests/native/parity.test.ts','tests/integration/network.test.ts']){
  const file=join(root,name);mkdirSync(join(file,'..'),{recursive:true});writeFileSync(file,'');
 }
 assert.deepEqual(testFiles(root),expected.sort());
});

test('clean removes only declared generated output and preserves evidence and symlink targets',t=>{
 const fixture=mkdtempSync(join(tmpdir(),'atom-clean-'));
 t.after(()=>rmSync(fixture,{recursive:true,force:true}));
 const root=join(fixture,'project'),outside=join(fixture,'outside-evidence');
 mkdirSync(root);mkdirSync(outside);writeFileSync(join(outside,'receipt'),'retained');
 for(const name of ['.site','test-results','release','output','scientific','node_modules','src']){
  mkdirSync(join(root,name));writeFileSync(join(root,name,'receipt'),'retained');
 }
 // Old reports and both top-level and nested links must be safe to discard.
 symlinkSync(outside,join(root,'playwright-report'),'dir');
 symlinkSync(outside,join(root,'.site','evidence-link'),'dir');
 clean(root);
 for(const name of ['playwright-report','test-results'])assert.equal(existsSync(join(root,name)),false,name);
 for(const name of ['.site','release','output','scientific','node_modules','src'])assert.equal(readFileSync(join(root,name,'receipt'),'utf8'),'retained',name);
 assert.equal(readFileSync(join(outside,'receipt'),'utf8'),'retained');
 clean(root); // Already-clean and stale pre-migration outputs need no special state.
});
