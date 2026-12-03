import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,cp,readFile,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,dirname} from 'node:path';
import {mkdir} from 'node:fs/promises';
import {checkParticleBinary,particleSourceFiles,particleBinaryFile} from '../scripts/rust-particle-plugin.mjs';
test('browser build accepts the retained binary and rejects changed source or corrupt bytes',async t=>{
 const root=await mkdtemp(join(tmpdir(),'particle-admission-'));t.after(()=>rm(root,{recursive:true,force:true}));
 for(const p of [...particleSourceFiles,particleBinaryFile]){await mkdir(dirname(join(root,p)),{recursive:true});await cp(p,join(root,p));}
 const original=await checkParticleBinary(root);assert.match(original.binarySHA256,/^[a-f0-9]{64}$/);
 const source=join(root,particleSourceFiles[0]),old=await readFile(source);await writeFile(source,Buffer.concat([old,Buffer.from('\n')]));
 await assert.rejects(checkParticleBinary(root),/stale/);await writeFile(source,old);
 await writeFile(join(root,particleBinaryFile),'broken');await assert.rejects(checkParticleBinary(root),WebAssembly.CompileError);
});

test('kernel CI builds existing manifests and retains native and browser parity checks',async()=>{
 const workflow=await readFile('.github/workflows/kernels.yml','utf8');
 const manifests=[...workflow.matchAll(/--manifest-path ([^\s]+)/g)].map(match=>match[1]);
 assert.ok(manifests.length>0);
 for(const manifest of manifests)await readFile(manifest);
 assert.match(workflow,/cargo \+1\.100\.1 test --locked --manifest-path scientific\/rust-particles\/Cargo\.toml/);
 assert.match(workflow,/tests\/native\/\*\.test\.ts tests\/rust-particle-build\.test\.ts/);
 assert.doesNotMatch(workflow,/scientific\/(?:rust-engineering|reactor-engineering)/);
});
