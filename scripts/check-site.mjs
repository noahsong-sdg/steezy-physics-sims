import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import assert from 'node:assert/strict';
import {createSourceFile,ScriptTarget,isImportDeclaration,isExportDeclaration,isStringLiteral} from 'typescript';
import {dirname,resolve} from 'node:path';
for(const name of readdirSync('release',{recursive:true,encoding:'utf8'}).filter(name=>name.endsWith('.js'))){
 const module=createSourceFile(name,readFileSync(`release/${name}`,'utf8'),ScriptTarget.ES2022);
 for(const statement of module.statements){
  if(!isImportDeclaration(statement)&&!isExportDeclaration(statement))continue;
  const specifier=statement.moduleSpecifier;
  if(specifier&&isStringLiteral(specifier)&&specifier.text.startsWith('.'))
   assert.ok(existsSync(resolve('release',dirname(name),specifier.text)),`Missing module imported by ${name}: ${specifier.text}`);
 }
}
const marathonHtml=readFileSync('release/marathon.html','utf8');
const marathonIds=new Set([...marathonHtml.matchAll(/id="([^"]+)"/g)].map(match=>match[1]));
for(const match of readFileSync('src/apps/marathon/entry.ts','utf8').matchAll(/\$\('([a-z][a-z0-9-]*)'\)/g))
 assert.ok(marathonIds.has(match[1]),`Missing Marathon control in marathon.html: ${match[1]}`);
for(const name of ['index.html','why.html','marathon.html','marathon-course.html','antares.html','antares-reactor.html','antares-materials.html','antares-accelerator.html','smes.html','xlight.html','how-it-works.html','guide.html','tutorial-03.html','tutorial-04.html','tutorial-05.html','tutorial-06.html','tutorial-07.html','start.html','equilibrium.html','learn.html','plasma-modeling.html','studies.html','qualification.html']){
 const page=readFileSync(`release/${name}`,'utf8');
 for(const match of page.matchAll(/(?:src|href)="(\/[^"#]+)"/g)){
  const path=new URL(match[1],'https://example.org').pathname;
  assert.ok(existsSync(`release${path==='/'?'/index.html':path}`),`Missing published resource in ${name}: ${match[1]}`);
 }
}
for(const name of ['controls','transport','thermal','beam','collection','evidence'])
 assert.ok(!existsSync(`release/learn-${name}.html`),`Retired reader was emitted: ${name}`);
for(const retired of ['laurelin.html','systems.html','AUDIT-REPORT.md','STAGE4-IMPLEMENTATION.md','COUPLED-TARGET-V35.md'])
 assert.ok(!existsSync(`release/${retired}`),`Retired or internal audit file leaked into release/: ${retired}`);
for(const [,font]of readFileSync('release/fonts.css','utf8').matchAll(/url\((\/fonts\/[^)]+)\)/g))
 assert.ok(existsSync(`release${font}`),`Missing interface font: ${font}`);
assert.ok(existsSync('release/_redirects'),'Missing retired-reader redirects');
for(const name of readdirSync('release',{recursive:true,encoding:'utf8'}).filter(name=>name.endsWith('.css'))){
 const css=readFileSync(`release/${name}`,'utf8');
 for(const [,url]of css.matchAll(/url\(["']?([^"')]+)["']?\)/g)){
  if(/^(?:#|data:|https?:)/.test(url))continue;
  const path=url.startsWith('/')?resolve('release',url.slice(1)):resolve('release',dirname(name),url);
  assert.ok(existsSync(path),`Missing CSS resource in ${name}: ${url}`);
 }
}
const sourceRevisions=new Set();
for(const name of ['guide.html','tutorial-03.html','tutorial-04.html','tutorial-05.html','tutorial-06.html','tutorial-07.html','qualification.html','how-it-works.html']){
 const links=[...readFileSync(`release/${name}`,'utf8').matchAll(/href="https:\/\/github\.com\/noahsong-sdg\/mass-spinner\/blob\/([^"?#]+)"/g)];
 assert.ok(links.length,`Missing source links in ${name}`);
 for(const [,path]of links){
  const revision=path.split('/')[0];
  assert.match(revision,/^[0-9a-f]{40}$/,`Unpinned source link in ${name}: ${path}`);
  sourceRevisions.add(revision);
 }
}
assert.equal(sourceRevisions.size,1,'Published guides must identify the same producing release.');
for(const name of readdirSync('release/assets').filter(name=>name.endsWith('.js'))){
  const parsed=spawnSync(process.execPath,['--check',`release/assets/${name}`],{encoding:'utf8'});
  assert.equal(parsed.status,0,parsed.stderr);
}
for(const name of ['how-it-works.html','guide.html','guide.css','qualification.html','asset-qualification.json',
 'marathon-reference/neutrons-v35.json','marathon-reference/h1-endfb81-v35.json','marathon-reference/implantation-v35.json',
 'xlight/explorer_results.json','xlight/xlight_results.json','xlight/optics_results.json','renders/xlight.svg'])
  assert.ok(existsSync(`release/${name}`),`Missing deployment asset: ${name}`);
const apparatus=JSON.parse(readFileSync('release/renders/manifest.json','utf8'));
for(const mode of ['beam-target']){
 const asset=apparatus.assets[mode];assert.ok(asset,`Missing rendered mechanism: ${mode}`);
 for(const path of [asset.image,asset.png,asset.model])assert.ok(path&&existsSync(`release${path}`),`Missing apparatus resource: ${path}`);
}
assert.ok(existsSync('release/models/centrifuge-assembly.glb'),'Missing live centrifuge assembly');
assert.ok(readdirSync('release/assets').some(name=>name.startsWith('worker-')),'Missing physics worker');
console.log('Built modules parse; HTML resources, physics worker and deployment assets exist. Not a browser runtime check.');
