import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync,readdirSync} from 'node:fs';

test('public asset inventory excludes archived process records and retired render payloads',()=>{
 const paths=readdirSync('web-assets',{recursive:true,encoding:'utf8'});
 assert.equal(paths.some(path=>/^(?:AUDIT|STAGE|STAGES-|NEXT-STAGES).*\.md$/.test(path)),false);
 for(const path of ['convergence','research-recordings.json','RUSTBCA-REFERENCE-V23.json','models/blanket.glb','separator.glb','separator-cutaway.png','reference-atlas','argon-reference','research-depth','systems.html']){
  assert.equal(existsSync(`web-assets/${path}`),false,path);
  assert.ok(existsSync(`archive/retired-web-assets/${path}`),path);
 }
 const manifest=JSON.parse(readFileSync('web-assets/renders/manifest.json','utf8'));
 assert.deepEqual(Object.keys(manifest.assets).sort(),['beam-target','centrifuge']);
 for(const asset of Object.values(manifest.assets) as {image:string;png:string;model:string}[]){
  for(const path of [asset.image,asset.png,asset.model])assert.ok(existsSync(`web-assets${path}`),path);
 }
 for(const path of ['_redirects','fonts.css','guide.css','documentation.css','how-it-works.html','models/centrifuge-assembly.glb','models/gas-cell.glb','models/gas-markers.glb','GEANT4-LICENSE.txt'])assert.ok(existsSync(`web-assets/${path}`),path);
});
