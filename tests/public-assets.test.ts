import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync,readdirSync} from 'node:fs';

test('public asset inventory excludes archived process records and retired render payloads',()=>{
 const paths=readdirSync('web-assets',{recursive:true,encoding:'utf8'});
 assert.equal(paths.some(path=>path.endsWith('.html')),false,'delivered HTML belongs to the pre-Vite renderer');
 assert.equal(paths.some(path=>/^(?:AUDIT|STAGE|STAGES-|NEXT-STAGES).*\.md$/.test(path)),false);
 for(const path of ['convergence','research-recordings.json','RUSTBCA-REFERENCE-V23.json','models/blanket.glb','separator.glb','separator-cutaway.png','reference-atlas','argon-reference','research-depth','systems.html']){
  assert.equal(existsSync(`web-assets/${path}`),false,path);

 }
 const manifest=JSON.parse(readFileSync('web-assets/renders/manifest.json','utf8'));
 assert.deepEqual(Object.keys(manifest.assets).sort(),['beam-target']);
 for(const asset of Object.values(manifest.assets) as {image:string;png:string;model:string}[]){
  for(const path of [asset.image,asset.png,asset.model])assert.ok(existsSync(`web-assets${path}`),path);
 }
 for(const path of ['_redirects','fonts.css','guide.css','documentation.css','models/centrifuge-assembly.glb','GEANT4-LICENSE.txt'])assert.ok(existsSync(`web-assets/${path}`),path);
});

test('retired presentation assets stay outside the public payload',()=>{
 for(const name of ['centrifuge','curved','doublewell','gas-cell','gas-markers','gyro','icr','rotating']){
  assert.equal(existsSync(`web-assets/models/${name}.glb`),false,name);
 }
 for(const name of ['convergence','drift','entropy'])assert.equal(existsSync(`web-assets/learning/research-${name}.png`),false,name);
 const manifest=JSON.parse(readFileSync('web-assets/renders/manifest.json','utf8'));
 for(const asset of Object.values(manifest.assets) as {model:string}[])assert.ok(existsSync(`web-assets${asset.model}`),asset.model);
});
