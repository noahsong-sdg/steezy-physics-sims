import test from 'node:test';
import assert from 'node:assert/strict';
import {cpSync,mkdirSync,mkdtempSync,readFileSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {spawnSync} from 'node:child_process';

test('the development renderer rejects changed study bytes before replacing existing generated pages',t=>{
 const root=mkdtempSync(join(tmpdir(),'site-admission-'));t.after(()=>rmSync(root,{recursive:true,force:true}));
 cpSync('public-study-editions.json',join(root,'public-study-editions.json'));
 mkdirSync(join(root,'web-assets'));
 for(const study of ['smes','xlight'])cpSync(join('web-assets',study),join(root,'web-assets',study),{recursive:true});
 mkdirSync(join(root,'.site'));const oldPage=join(root,'.site','old.html');
 writeFileSync(oldPage,'previous complete generated site');
 const study=join(root,'web-assets/smes/public-study.json');
 writeFileSync(study,readFileSync(study,'utf8')+'\n');
 const result=spawnSync(process.execPath,[resolve('scripts/render-site.mjs')],{cwd:root,encoding:'utf8'});
 assert.notEqual(result.status,0);
 assert.match(result.stderr,/Changed public study asset/);
 assert.equal(readFileSync(oldPage,'utf8'),'previous complete generated site');
});
