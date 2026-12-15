import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {cpSync,mkdtempSync,mkdirSync,readFileSync,writeFileSync,rmSync,existsSync,renameSync,symlinkSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {admitStudy,checkPublicStudies,importPublicStudy,type StudyManifest} from '../../scripts/public-study.js';
const hash=(bytes:Uint8Array)=>createHash('sha256').update(bytes).digest('hex');
function fixture(t:test.TestContext){
 const root=mkdtempSync(join(tmpdir(),'public-study-'));t.after(()=>rmSync(root,{recursive:true,force:true}));
 const bundle=join(root,'bundle');mkdirSync(bundle);mkdirSync(join(root,'web-assets'));
 const bytes=readFileSync(resolve(import.meta.dirname,'../../web-assets/smes/public-study.json'));writeFileSync(join(bundle,'public-study.json'),bytes);
 const manifest:StudyManifest={schema:1,study:'smes',edition:'historical-fixture',kind:'historical-public-edition',qualification:'software-consistency-only',
  producer:{revision:'a'.repeat(40),sources:{'historical-public-study.json':'b'.repeat(64)}},
  files:{'public-study.json':{sha256:hash(bytes),bytes:bytes.length}},units:{cost:'20-year M USD'}};
 const publish=()=>{const encoded=Buffer.from(JSON.stringify(manifest));writeFileSync(join(bundle,'manifest.json'),encoded);return {edition:manifest.edition,manifestSha256:hash(encoded)};};
 return {root,bundle,bytes,manifest,publish};
}
test('admission binds reviewed manifest independently of self-consistent edited content',t=>{
 const {bundle,manifest,publish}=fixture(t),approved=publish();
 admitStudy(bundle,'smes',approved);
 const changed=Buffer.from('{"recorded":999}');writeFileSync(join(bundle,'public-study.json'),changed);
 manifest.files['public-study.json']={sha256:hash(changed),bytes:changed.length};publish();
 assert.throws(()=>admitStudy(bundle,'smes',approved),/Unapproved/);
});
test('admission rejects altered asset bytes and a changed producer identity',t=>{
 const {bundle,manifest,publish}=fixture(t),approved=publish();
 writeFileSync(join(bundle,'public-study.json'),'{}');
 assert.throws(()=>admitStudy(bundle,'smes',approved),/Changed public study asset/);
 manifest.producer.sources['historical-public-study.json']='c'.repeat(64);publish();
 assert.throws(()=>admitStudy(bundle,'smes',approved),/Unapproved/);
});
test('exact inventory excludes private paths even with a newly reviewed malformed manifest',t=>{
 const {bundle,manifest,publish}=fixture(t);
 manifest.files['../private.json']={sha256:'a'.repeat(64),bytes:2};
 assert.throws(()=>admitStudy(bundle,'smes',publish()),/inventory/);
});
test('import publishes only approved public assets and refuses unapproved input before mutation',t=>{
 const {root,bundle,publish}=fixture(t),approved=publish();
 writeFileSync(join(root,'public-study-editions.json'),JSON.stringify({smes:approved}));
 writeFileSync(join(bundle,'private-learner-record.json'),'do not copy');
 importPublicStudy(root,bundle,'smes');
 const target=join(root,'web-assets/smes');
 assert.equal(existsSync(join(target,'private-learner-record.json')),false);
 assert.deepEqual(readFileSync(join(target,'public-study.json')),readFileSync(join(bundle,'public-study.json')));
 writeFileSync(join(bundle,'manifest.json'),'{}');
 assert.throws(()=>importPublicStudy(root,bundle,'smes'),/Unapproved/);
 assert.equal(readFileSync(join(target,'manifest.json'),'utf8').includes('historical-fixture'),true);
});
test('committed public bundles verify without producer checkout access',()=>{
 checkPublicStudies(resolve(import.meta.dirname,'../..'));
});

test('a reviewed manifest cannot admit missing SMES data fields',t=>{
 const {bundle,manifest,publish}=fixture(t);
 const bytes=Buffer.from('{}');writeFileSync(join(bundle,'public-study.json'),bytes);
 manifest.files['public-study.json']={sha256:hash(bytes),bytes:bytes.length};
 assert.throws(()=>admitStudy(bundle,'smes',publish()),/study array/);
});
test('a reviewed xLight manifest must agree with the explorer producer digests',t=>{
 const root=mkdtempSync(join(tmpdir(),'xlight-admission-'));t.after(()=>rmSync(root,{recursive:true,force:true}));
 const source=resolve(import.meta.dirname,'../../web-assets/xlight');cpSync(source,root,{recursive:true});
 const manifest=JSON.parse(readFileSync(join(root,'manifest.json'),'utf8')) as StudyManifest;
 const data=JSON.parse(readFileSync(join(root,'explorer_results.json'),'utf8')) as {sources:Record<string,string>};
 data.sources['optics_fe.py']='a'.repeat(64);const bytes=Buffer.from(JSON.stringify(data));writeFileSync(join(root,'explorer_results.json'),bytes);
 manifest.files['explorer_results.json']={sha256:hash(bytes),bytes:bytes.length};
 const encoded=Buffer.from(JSON.stringify(manifest));writeFileSync(join(root,'manifest.json'),encoded);
 assert.throws(()=>admitStudy(root,'xlight',{edition:manifest.edition,manifestSha256:hash(encoded)}),/producer digest differs/);
});
test('source manifest symlinks and destination ancestor symlinks are rejected before writes',t=>{
 const {root,bundle,publish}=fixture(t),approved=publish();
 const original=join(bundle,'actual-manifest.json');renameSync(join(bundle,'manifest.json'),original);symlinkSync(original,join(bundle,'manifest.json'));
 assert.throws(()=>admitStudy(bundle,'smes',approved),/regular file/);
 rmSync(join(bundle,'manifest.json'));renameSync(original,join(bundle,'manifest.json'));
 writeFileSync(join(root,'public-study-editions.json'),JSON.stringify({smes:approved}));
 const external=join(root,'external');mkdirSync(external);rmSync(join(root,'web-assets'),{recursive:true});symlinkSync(external,join(root,'web-assets'));
 assert.throws(()=>importPublicStudy(root,bundle,'smes'),/source-owned/);
 assert.equal(existsSync(join(external,'smes')),false);
});
test('build admission refuses extra public files outside the approved study inventory',t=>{
 const root=mkdtempSync(join(tmpdir(),'public-study-inventory-'));t.after(()=>rmSync(root,{recursive:true,force:true}));
 const project=resolve(import.meta.dirname,'../..');mkdirSync(join(root,'web-assets'));
 cpSync(join(project,'public-study-editions.json'),join(root,'public-study-editions.json'));
 for(const study of ['smes','xlight'])cpSync(join(project,'web-assets',study),join(root,'web-assets',study),{recursive:true});
 checkPublicStudies(root);
 writeFileSync(join(root,'web-assets/smes/private-notes.json'),'private');
 assert.throws(()=>checkPublicStudies(root),/Unexpected public directory/);
});
