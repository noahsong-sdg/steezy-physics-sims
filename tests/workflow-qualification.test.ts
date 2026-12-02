import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {matchesGlob} from 'node:path';

test('maintained qualification workflows cover source changes after merge and on pull requests',()=>{
 const inputs:Record<string,string[]>={
  'blender-lts':['blender/render.py','web-assets/models/centrifuge-assembly.glb','ci/Dockerfile.blender'],
  'rust-particles':['scientific/rust-particles/src/lib.rs','src/coulomb.ts','tests/native/coupled-target-parity.test.ts','scripts/rust-particle-plugin.mjs'],
 };
 for(const [name,files]of Object.entries(inputs)){
  const path=`.github/workflows/${name}.yml`,source=readFileSync(path,'utf8');
  for(const event of ['push','pull_request']){
   const block=new RegExp(`^  ${event}:\\n((?:    [^\\n]*\\n)+)`,'m').exec(source)?.[1];
   assert.ok(block,`${name}: ${event} trigger required`);
   assert.doesNotMatch(block,/branches(?:-ignore)?:/,`${name}: qualification must survive leaving the migration branch`);
   const list=/paths: \[([^\]]+)\]/.exec(block)?.[1];
   assert.ok(list,`${name}: explicit path coverage required`);
   const patterns=list.split(',').map(value=>value.trim().replace(/^['"]|['"]$/g,''));
   for(const file of [...files,path])assert.ok(patterns.some(pattern=>matchesGlob(file,pattern)),`${name}: ${event} misses ${file}`);
  }
 }
});


test('retired campaign workflows remain historical records and are not executable automation',()=>{
 const retired=['active-science','fenicsx-qualification','benchmark-identifiability','liner-refinement','liner-storage','nested-coupling','public-data-qualification','publish-evidence','radial-study','rust-engineering','thermal-postprocessing','thermal-precision'];
 for(const name of retired){
  assert.equal(existsSync(`.github/workflows/${name}.yml`),false,`${name}: retired workflow must not execute`);
  assert.equal(existsSync(`archive/retired-workflows/${name}.yml`),true,`${name}: historical definition retained`);
 }
 const verify=readFileSync('.github/workflows/verify.yml','utf8');
 for(const retired of ['scientific/electron-applicability','test_argon_reference_export.py','test_dev_snapshot.py'])assert.ok(!verify.includes(retired),`${retired}: deleted suite must not execute`);
});
