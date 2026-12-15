import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,readFile,readdir,writeFile,rm,mkdir,cp} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {resolve,join,dirname} from 'node:path';
import {build,loadConfigFromFile} from 'vite';
import {renderSite} from '../../scripts/render-site.mjs';
import {checkAssembly} from '../../scripts/check-assembly.mjs';

test('all rendered routes bundle through Vite with complete module, stylesheet and font resources',async t=>{
 const root=await mkdtemp(join(tmpdir(),'site-build-'));t.after(()=>rm(root,{recursive:true,force:true}));
 const site=join(root,'site'),out=join(root,'release');
 await mkdir(site);await writeFile(join(site,'stale.html'),'retired pre-rendered output');
 const pages=await renderSite(site);
 assert.deepEqual(pages.slice().sort(),['index','why','beam-fusion','marathon','marathon-course','smes','xlight','antares','antares-reactor','antares-materials','antares-accelerator','equilibrium','start','learn','plasma-modeling','studies','guide','tutorial-03','tutorial-04','tutorial-05','tutorial-06','tutorial-07','how-it-works','qualification'].map(name=>`${name}.html`).sort());
 assert.equal((await readdir(site)).includes('stale.html'),false);
 // Loading preview configuration must work without reading a generated input directory.
 const config=await loadConfigFromFile({command:'serve',mode:'production',isPreview:true});
 assert.ok(config);assert.equal(config.config.build?.rolldownOptions?.input,undefined);
 await build({...config.config,configFile:false,root:site,logLevel:'silent',build:{...config.config.build,outDir:out,rolldownOptions:{input:pages.map(name=>join(site,name))}}});
 assert.deepEqual((await readdir(out)).filter(name=>name.endsWith('.html')).sort(),pages.slice().sort());
 let scripts=0,fonts=0;
 for(const name of pages){
  const html=await readFile(join(out,name),'utf8');
  const ids=[...html.matchAll(/\bid="([^"]+)"/g)].map(match=>match[1]);
  assert.equal(new Set(ids).size,ids.length,`${name} has duplicate control/output identities`);
  const entries=[...html.matchAll(/<script[^>]+type="module"[^>]+src="([^"]+)"/g)];
  assert.ok(entries.length,`${name} has no Vite module entry`);scripts+=entries.length;
  for(const [,url]of [...entries,...html.matchAll(/<link[^>]+href="(\/assets\/[^"#]+)"/g)]){
   assert.match(url,/^\/assets\//,`${name} bypassed Vite`);await readFile(join(out,url));
  }
 }
 for(const name of (await readdir(join(out,'assets'))).filter(name=>name.endsWith('.css'))){
  const css=await readFile(join(out,'assets',name),'utf8');
  for(const [,url]of css.matchAll(/url\(["']?([^"')]+)["']?\)/g)){
   if(/^(?:#|data:|https?:)/.test(url))continue;
   const path=url.startsWith('/')?join(out,url):resolve(out,'assets',url);
   await readFile(path);if(/\.(?:woff2?|ttf)$/.test(path))fonts++;
  }
 }
 assert.ok(scripts>=20);assert.ok(fonts>0,'KaTeX fonts must be emitted and referenced');
 assert.equal((await readFile(join(out,'models/centrifuge-assembly.glb'))).equals(await readFile('web-assets/models/centrifuge-assembly.glb')),true);
});

test('normal assembly admission rejects stale producing sources and altered retained bytes',async t=>{
 const root=await mkdtemp(join(tmpdir(),'assembly-binding-'));t.after(()=>rm(root,{recursive:true,force:true}));
 const receipt=JSON.parse(await readFile('docs/assembly-qualification.json','utf8'));
 for(const file of ['docs/assembly-qualification.json',...Object.keys(receipt.sourceFiles)]){
  await mkdir(dirname(join(root,file)),{recursive:true});await cp(file,join(root,file));
 }
 assert.equal((await checkAssembly(root)).bytes,(await readFile('web-assets/models/centrifuge-assembly.glb')).byteLength);
 const receiptPath=join(root,'docs/assembly-qualification.json');
 await writeFile(receiptPath,JSON.stringify({kind:'lossless-accessor-mesh-dedup'}));
 await assert.rejects(checkAssembly(root),/Unsupported assembly receipt/);
 await writeFile(receiptPath,JSON.stringify({...receipt,sourceFiles:{}}));
 await assert.rejects(checkAssembly(root),/Incomplete assembly source binding/);
 await writeFile(receiptPath,JSON.stringify(receipt));
 const source=join(root,'blender/build_fuel_assembly.py'),original=await readFile(source);
 await writeFile(source,Buffer.concat([original,Buffer.from('\n')]));
 await assert.rejects(checkAssembly(root),/source binding changed/);await writeFile(source,original);
 await writeFile(join(root,'web-assets/models/centrifuge-assembly.glb'),'corrupt');
 await assert.rejects(checkAssembly(root),/source binding changed/);
});


test('source files belong to the platform or study ownership roots',async()=>{
 const roots=await readdir('src',{withFileTypes:true});
 assert.deepEqual(roots.map(entry=>entry.name).sort(),['platform','studies']);
 assert.ok(roots.every(entry=>entry.isDirectory()));
 for(const path of ['platform/math/array-shape.ts','platform/provenance/producing-code.ts','studies/marathon/worker/wasm/browser-particles.ts','platform/shell/shell.ts','platform/controls/precise-controls.ts','platform/shell/catalog.ts','studies/marathon/view/laboratory.ts','studies/gallery/gallery.ts','studies/smes/entry.ts','studies/xlight/entry.ts','studies/antares/entry.ts','studies/marathon/entry.ts','studies/marathon/worker/worker.ts'])await readFile(join('src',path));
});
