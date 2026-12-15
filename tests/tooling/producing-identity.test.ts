import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,dirname} from 'node:path';
import {beamIdentity,beamSources} from '../../scripts/worker-identity-plugin.mjs';
test('beam identity follows producing bytes, including export aggregation and reference bytes at fixed HEAD',t=>{
 const root=mkdtempSync(join(tmpdir(),'beam-identity-'));t.after(()=>rmSync(root,{recursive:true,force:true}));
 for(const name of beamSources){mkdirSync(dirname(join(root,name)),{recursive:true});writeFileSync(join(root,name),'// original');}
 const first=beamIdentity(root);writeFileSync(join(root,'renderer.ts'),'changed rendering');assert.deepEqual(beamIdentity(root),first);
 writeFileSync(join(root,beamSources[0]),'export const equation=2;');assert.notEqual(beamIdentity(root).sourceHash,first.sourceHash);
 const model=beamIdentity(root);writeFileSync(join(root,'src/studies/antares/beam-study.ts'),'const seeds=[7,19,43,103];');assert.notEqual(beamIdentity(root).sourceHash,model.sourceHash);
 const aggregation=beamIdentity(root);writeFileSync(join(root,'web-assets/beam-reference.json'),'{"edition":2}');assert.notEqual(beamIdentity(root).sourceHash,aggregation.sourceHash);
 writeFileSync(join(root,beamSources[0]),"import './new-model.js';");assert.throws(()=>beamIdentity(root),/closure/);
});

test('dev producing-source edit reloads configuration identity',async t=>{
 const {createServer}=await import('vite');
 const {fileURLToPath}=await import('node:url');
 const {readFileSync,realpathSync}=await import('node:fs');
 const root=realpathSync(mkdtempSync(join(tmpdir(),'beam-dev-identity-')));t.after(()=>rmSync(root,{recursive:true,force:true}));
 for(const name of beamSources){mkdirSync(dirname(join(root,name)),{recursive:true});writeFileSync(join(root,name),'// original');}
 writeFileSync(join(root,'package.json'),'{"type":"module"}');
 const helper=fileURLToPath(new URL('../../scripts/worker-identity-plugin.mjs',import.meta.url));
 writeFileSync(join(root,'entry.js'),'export const identity=__IDENTITY__;');
 writeFileSync(join(root,'vite.config.mjs'),`import {beamIdentity,beamIdentityRefresh} from ${JSON.stringify(helper)};export default {define:{__IDENTITY__:JSON.stringify(beamIdentity(${JSON.stringify(root)}))},plugins:[beamIdentityRefresh(${JSON.stringify(root)})]};`);
 let markReady!:()=>void;const ready=new Promise<void>(resolve=>{markReady=resolve;});
 const server=await createServer({root,configFile:join(root,'vite.config.mjs'),server:{host:'127.0.0.1',port:0},plugins:[{name:'fixture-watcher-ready',configureServer(server){server.watcher.once('ready',markReady);}}],logLevel:'silent'});
 t.after(()=>server.close());await server.listen();
 await Promise.race([ready,new Promise<never>((_,reject)=>{const timer=setTimeout(()=>reject(Error('producing source watcher readiness timed out')),10000);timer.unref();t.after(()=>clearTimeout(timer));})]);
 const changes:string[]=[];server.watcher.on('change',file=>changes.push(file));
 const before=server.config.define?.__IDENTITY__;assert.ok(before);
 const restart=server.restart.bind(server);let restarted:Promise<void>|undefined;
 server.restart=(...args)=>{restarted=restart(...args);return restarted;};
 writeFileSync(join(root,'src/studies/antares/beam-study.ts'),'const seeds=[7,19,43,103];');
 const changed=realpathSync(join(root,'src/studies/antares/beam-study.ts'));
 assert.ok(server.config.configFileDependencies.includes(changed));
 const deadline=Date.now()+10000;
 while(Date.now()<deadline&&!restarted)await new Promise(resolve=>setTimeout(resolve,50));
 assert.ok(restarted,'producing edit must restart configuration');await restarted;assert.ok(changes.includes(changed),'actual filesystem change must be observed');
 const after=server.config.define?.__IDENTITY__;
 assert.notEqual(after,before);assert.match(String(after),new RegExp(beamIdentity(root).sourceHash));
 assert.equal(readFileSync(join(root,'src/studies/antares/beam-study.ts'),'utf8'),'const seeds=[7,19,43,103];');
});
