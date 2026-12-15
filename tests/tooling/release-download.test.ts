import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,writeFile,readFile,rm,chmod} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {createHash} from 'node:crypto';
import {downloadReleaseFile,inspectReleaseRedirect,RELEASE_ORIGIN} from '../../scripts/release-download.ts';
import {sealRelease} from '../../scripts/release-manifest.ts';
import {bootstrapRelease} from '../../scripts/bootstrap-release.ts';
import {verifyDeployedRelease} from '../../scripts/verify-deployed-release.ts';

// Exercise the real subprocess boundary without binding sockets. Actual curl/TLS
// and proxy tunnelling remain in tests/integration/release-download.test.ts.
test('release transport enforces HTTPS flags, preserves bytes and reads the final CONNECT header block',async t=>{
 const root=await mkdtemp(join(tmpdir(),'release-transport-')),base=join(root,'base'),bin=join(root,'bin');
 const originalPath=process.env.PATH;
 t.after(async()=>{if(originalPath===undefined)delete process.env.PATH;else process.env.PATH=originalPath;await rm(root,{recursive:true,force:true});});
 await mkdir(base);await mkdir(bin);
 await writeFile(join(base,'index.html'),'qualified index bytes');await writeFile(join(base,'guide.html'),'qualified guide bytes');
 await writeFile(join(base,'_redirects'),'/old /guide#current 301\n');await writeFile(join(base,'_headers'),'/*\n  X-Test: qualified\n');
 await sealRelease(base,'a'.repeat(40));const manifest=await readFile(join(base,'release-manifest.json'));
 const calls=join(root,'calls.jsonl'),wrong=join(root,'wrong');
 const curl=join(bin,'curl');
 await writeFile(curl,`#!${process.execPath}
const fs=require('node:fs'),args=process.argv.slice(2),url=new URL(args.at(-1));
fs.appendFileSync(${JSON.stringify(calls)},JSON.stringify(args)+'\\n');
const option=name=>args[args.indexOf(name)+1];
if(option('--proto')!=='=https'||!args.includes('--fail'))process.exit(2);
if(args.includes('--dump-header')){
 process.stdout.write('HTTP/1.1 200 Connection established\\r\\n\\r\\nHTTP/2 301\\r\\nLocation: '+(fs.existsSync(${JSON.stringify(wrong)})?'/wrong':'/guide#current')+'\\r\\n\\r\\n');
}else{
 if(!args.includes('--location')||option('--max-redirs')!=='5'||option('--proto-redir')!=='=https')process.exit(2);
 if(url.pathname==='/loop'){process.stderr.write('Maximum redirects followed');process.exit(47);}
 if(url.pathname==='/downgrade'){process.stderr.write('Protocol http disabled');process.exit(1);}
 const name=url.pathname==='/guide.html'?'guide.html':decodeURIComponent(url.pathname.slice(1));
 if(name==='_headers'||name==='_redirects')process.exit(22);
 process.stdout.write(fs.readFileSync(${JSON.stringify(base)}+'/'+name));
}`);
 await chmod(curl,0o755);process.env.PATH=bin+':'+originalPath;
 const download=(name:string)=>downloadReleaseFile(name),inspect=(source:string)=>inspectReleaseRedirect(source);
 assert.equal(Buffer.from(await download('guide.html')).toString(),'qualified guide bytes');
 await assert.rejects(download('loop'),/redirects followed/);await assert.rejects(download('downgrade'),/Protocol http disabled/);
 await bootstrapRelease(base,join(root,'restored'),createHash('sha256').update(manifest).digest('hex'),download);
 await verifyDeployedRelease(base,download,inspect);
 assert.deepEqual(await inspect('/old'),{status:301,location:'/guide#current'});
 await writeFile(wrong,'');await assert.rejects(verifyDeployedRelease(base,download,inspect),/Deployed redirect differs/);
 const requests=(await readFile(calls,'utf8')).trim().split('\n').map(line=>JSON.parse(line).at(-1));
 assert.ok(requests.every(url=>!url.endsWith('/_headers')&&!url.endsWith('/_redirects')));
});

test('release tooling and deployment checks use the configured Pages address',async()=>{
 const config=JSON.parse(await readFile('wrangler.jsonc','utf8'));
 assert.equal(RELEASE_ORIGIN,`https://${config.name}.pages.dev/`);
 assert.equal(config.pages_build_output_dir,'./release');
 assert.equal(config.assets,undefined);
 const workflow=await readFile('.github/workflows/deploy.yml','utf8');
 assert.ok(workflow.includes(`wrangler pages deploy release --project-name ${config.name} --branch main --force`));
 assert.ok(workflow.includes(`${RELEASE_ORIGIN}release-manifest.json`));
 assert.ok(workflow.includes(`PLAYWRIGHT_BASE_URL: ${RELEASE_ORIGIN.slice(0,-1)}`));
});
