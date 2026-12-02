import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';

test('strict test coverage excludes only the recorded historical harness debt',()=>{
 const config=JSON.parse(readFileSync('tsconfig.tooling.json','utf8')) as {include:string[];exclude:string[]};
 const debt=JSON.parse(readFileSync('docs/tooling-type-debt.json','utf8')) as {files:Record<string,Record<string,number>>};
 assert.ok(config.include.includes('tests/**/*.ts'),'new tests must be checked by default');
 assert.ok(config.include.includes('tests/**/*.ts')&&config.include.includes('scripts/**/*.ts'));
 const scripts=JSON.parse(readFileSync('docs/script-type-debt.json','utf8')) as typeof debt;
 assert.deepEqual([...config.exclude].sort(),[...Object.keys(debt.files),...Object.keys(scripts.files),'scripts/types/**'].sort(),'exemptions require a diagnostic inventory');
 for(const [file,codes]of Object.entries({...debt.files,...scripts.files})){
  assert.match(file,/^(?:tests|scripts)\/.+\.(?:ts|mjs)$/);assert.ok(existsSync(file),file);
  assert.ok(Object.keys(codes).length>0,file);
  for(const count of Object.values(codes))assert.ok(Number.isSafeInteger(count)&&count>0,file);
 }
});
