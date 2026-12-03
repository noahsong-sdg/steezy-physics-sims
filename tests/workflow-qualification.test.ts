import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {matchesGlob} from 'node:path';

test('maintained kernel workflow covers Rust and TypeScript particle sources on main and pull requests',()=>{
 const files=['scientific/rust-particles/Cargo.toml','src/core/wasm/browser-particles.ts','src/apps/marathon/worker/rust-fuel-transport.ts','tests/native/coulomb.test.ts','tests/rust-particle-build.test.ts','.github/workflows/kernels.yml'];
 const source=readFileSync('.github/workflows/kernels.yml','utf8');
 for(const event of ['push','pull_request']){
  const block=new RegExp(`^  ${event}:\\n((?:    [^\\n]*\\n)+)`,'m').exec(source)?.[1];
  assert.ok(block,`kernels: ${event} trigger required`);
  if(event==='push')assert.match(block,/branches: \[main\]/,'kernels: only main needs push runs');
  else assert.doesNotMatch(block,/branches(?:-ignore)?:/);
  const list=/paths: \[([^\]]+)\]/.exec(block)?.[1];
  assert.ok(list,'kernels: explicit path coverage required');
  const patterns=list.split(',').map(value=>value.trim().replaceAll("'",''));
  for(const file of files)assert.ok(patterns.some(pattern=>matchesGlob(file,pattern)),`kernels: ${event} misses ${file}`);
 }
});

test('four workflow owners preserve release admission, pinned actions, and avoid duplicate feature-branch runs',()=>{
 assert.deepEqual(readdirSync('.github/workflows').sort(),['assets.yml','deploy.yml','kernels.yml','verify.yml']);
 for(const name of ['verify','kernels','deploy','assets']){
  const source=readFileSync(`.github/workflows/${name}.yml`,'utf8');
  for(const [,action]of source.matchAll(/uses: ([^\n]+)/g))assert.match(action,/@[0-9a-f]{40}$/);
 }
 for(const name of ['verify','kernels']){
  const source=readFileSync(`.github/workflows/${name}.yml`,'utf8');
  assert.match(source,/  push:\n    branches: \[main\]/);
  assert.match(source,/  pull_request:/);
 }
 const verify=readFileSync('.github/workflows/verify.yml','utf8');
 assert.match(verify,/inputs.candidate_run_id != ''/);assert.match(verify,/inputs.baseline_revision != ''/);
 const deploy=readFileSync('.github/workflows/deploy.yml','utf8');
 assert.match(deploy,/scripts\/verify-deployed-release.ts release/);
});
