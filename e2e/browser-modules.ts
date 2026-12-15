import type {Page} from '@playwright/test';
import {build} from 'vite';
import {mkdtemp,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {execFileSync} from 'node:child_process';
import {rustParticlePlugin} from '../scripts/rust-particle-plugin.mjs';

const root=resolve(import.meta.dirname,'..');
const bundles=new Map<string,Promise<{script:string;assets:Map<string,string|Uint8Array>}>>();

/** Exercise source adapters with the browser's actual DOM, without shipping a test API. */
export async function loadBrowserModules(page:Page,modules:Record<string,string>,body='<main></main>'){
 const key=JSON.stringify(modules);
 let pending=bundles.get(key);
 if(!pending){
  pending=(async()=>{
   const directory=await mkdtemp(join(tmpdir(),'atom-browser-modules-'));
   try{
    const entry=join(directory,'entry.ts');
    const imports=Object.entries(modules).map(([name,path],index)=>`import * as m${index} from ${JSON.stringify(resolve(root,path))};`);
    const exports=Object.keys(modules).map((name,index)=>`${JSON.stringify(name)}:m${index}`);
    await writeFile(entry,`${imports.join('\n')}\nexport const modules={${exports.join(',')}};`);
    const result=await build({configFile:false,root,logLevel:'silent',define:{__BEAM_SOURCE_REVISION__:JSON.stringify(execFileSync('git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8'}).trim())},worker:{format:'es',plugins:()=>[rustParticlePlugin(root)]},build:{write:false,minify:false,lib:{entry,name:'AtomBrowserFixture',formats:['iife']}}});
    const outputs=Array.isArray(result)?result:[result];
    const chunks=outputs.flatMap(output=>'output'in output?output.output:[]).filter(output=>output.type==='chunk');
    if(chunks.length!==1)throw new Error('Expected one browser fixture module.');
    const assets=new Map<string,string|Uint8Array>();
    for(const output of outputs.flatMap(output=>'output'in output?output.output:[]))if(output.type==='asset')assets.set('/'+output.fileName,output.source);
    return {script:chunks[0]!.code,assets};
   }finally{await rm(directory,{recursive:true,force:true});}
  })();
  bundles.set(key,pending);
 }
 const {script,assets}=await pending;
 await page.route('**/assets/**',route=>{const path=new URL(route.request().url()).pathname,source=assets.get(path);return source===undefined?route.continue():route.fulfill({body:typeof source==='string'?source:Buffer.from(source),contentType:path.endsWith('.wasm')?'application/wasm':'text/javascript'});});
 await page.route('**/__test__/modules.html',route=>route.fulfill({contentType:'text/html',body:`<!doctype html><html><body>${body}</body></html>`}));
 await page.goto('/__test__/modules.html');
 await page.addScriptTag({content:script});
}

declare global {var AtomBrowserFixture:{modules:Record<string,any>};}

/** Mount a focused fixture whose exported functions run in the actual browser realm. */
export async function mountBrowserFixture(page:Page,path:string){
 await loadBrowserModules(page,{fixture:path});
}
