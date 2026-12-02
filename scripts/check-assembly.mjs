import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {validateBytes} from 'gltf-validator';

/** Admit the retained qualified bytes and their recorded source binding, without optimizing. @param {string} root */
export async function checkAssembly(root){
 const receipt=JSON.parse(readFileSync(resolve(root,'docs/assembly-qualification.json'),'utf8'));
 assert.equal(receipt.kind,'retained-assembly-source-binding','Unsupported assembly receipt');
 assert.deepEqual(Object.keys(receipt.sourceFiles).sort(),[
  'web-assets/models/centrifuge-assembly.glb','blender/build_fuel_assembly.py','blender/render.py','scripts/qualify-gltf.ts',
 ].sort(),'Incomplete assembly source binding');
 for(const [file,expected]of Object.entries(receipt.sourceFiles)){
  const actual=createHash('sha256').update(readFileSync(resolve(root,file))).digest('hex');
  assert.equal(actual,expected,`Assembly source binding changed: ${file}. Regenerate and review the qualification receipt.`);
 }
 const bytes=readFileSync(resolve(root,'web-assets/models/centrifuge-assembly.glb'));
 const validation=await validateBytes(bytes,{uri:'centrifuge-assembly.glb',maxIssues:1000});
 assert.equal(validation.issues.numErrors,0,'Retained assembly failed Khronos validation');
 assert.ok(bytes.byteLength<=1_200_000,'Assembly exceeds the 1.2 MB delivery budget');
 return {...receipt,bytes:bytes.byteLength,validation};
}
