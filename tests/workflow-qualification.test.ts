import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {matchesGlob} from 'node:path';

test('maintained qualification workflows cover source changes after merge and on pull requests',()=>{
 const inputs:Record<string,string[]>={
  'science':['scientific/active/uv.lock','scientific/catalog/evidence.json','scientific/public-data-campaign/study.py','src/apps/marathon/centrifuge/fuel-thermal.ts','src/core/math/array-shape.ts','schemas/scenario.json','scripts/export-thermal-toolchain.ts','package-lock.json','ci/Dockerfile.science'],
  'assets':['blender/render.py','web-assets/models/centrifuge-assembly.glb','ci/Dockerfile.blender'],
 };
 for(const [name,files]of Object.entries(inputs)){
  const path=`.github/workflows/${name}.yml`,source=readFileSync(path,'utf8');
  for(const event of ['push','pull_request']){
   const block=new RegExp(`^  ${event}:\\n((?:    [^\\n]*\\n)+)`,'m').exec(source)?.[1];
   assert.ok(block,`${name}: ${event} trigger required`);
   if(event==='push')assert.match(block,/branches: \[main\]/,`${name}: only main needs push runs`);
   else assert.doesNotMatch(block,/branches(?:-ignore)?:/);
   const list=/paths: \[([^\]]+)\]/.exec(block)?.[1];
   assert.ok(list,`${name}: explicit path coverage required`);
   const patterns=list.split(',').map(value=>value.trim().replaceAll("\'",''));
   for(const file of [...files,path])assert.ok(patterns.some(pattern=>matchesGlob(file,pattern)),`${name}: ${event} misses ${file}`);
  }
 }
});

test('six workflow owners preserve release admission and avoid duplicate feature-branch runs',()=>{
 assert.deepEqual(readdirSync('.github/workflows').sort(),['assets.yml','deploy.yml','kernels.yml','publish-evidence.yml','science.yml','verify.yml']);
 for(const name of ['verify','kernels','science','assets']){
  const source=readFileSync(`.github/workflows/${name}.yml`,'utf8');
  assert.match(source,/  push:\n    branches: \[main\]/);
  assert.match(source,/  pull_request:/);
  for(const [,action]of source.matchAll(/uses: ([^\n]+)/g))assert.match(action,/@[0-9a-f]{40}$/);
 }
 const verify=readFileSync('.github/workflows/verify.yml','utf8');
 assert.match(verify,/inputs.candidate_run_id != ''/);assert.match(verify,/inputs.baseline_revision != ''/);
 const deploy=readFileSync('.github/workflows/deploy.yml','utf8');
 assert.match(deploy,/scripts\/verify-deployed-release.ts release/);
 const publish=readFileSync('.github/workflows/publish-evidence.yml','utf8');
 for(const workflow of ['science','assets'])assert.ok(publish.includes(`.github/workflows/${workflow}.yml`));
});
