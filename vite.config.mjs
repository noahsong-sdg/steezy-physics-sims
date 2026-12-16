import {execFileSync} from 'node:child_process';
import {defineConfig} from 'vite';
import {checkAssembly} from './scripts/check-assembly.mjs';
import {readdirSync} from 'node:fs';
import {createRequire} from 'node:module';
import {dirname,resolve} from 'node:path';
import {workerIdentityPlugin,beamIdentity,beamIdentityRefresh} from './scripts/worker-identity-plugin.mjs';
import {rustParticlePlugin,particleSourceFiles,particleBinaryFile} from './scripts/rust-particle-plugin.mjs';
import {assetTrimPlugin} from './scripts/vite-asset-trim-plugin.mjs';
const siteRoot=process.env.ATOM_SITE_ROOT??resolve('.site');
const require=createRequire(import.meta.url);
const three=resolve(dirname(require.resolve('three')),'..');
export default defineConfig(({command,isPreview})=>({
  define:isPreview?{}:{__BEAM_PRODUCING_CODE__:JSON.stringify(beamIdentity(process.cwd())),__BEAM_SOURCE_REVISION__:JSON.stringify(execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim())},
  plugins:[...assetTrimPlugin(process.cwd()),beamIdentityRefresh(process.cwd()),{...rustParticlePlugin(process.cwd()),apply:'serve'},{
    name:'qualified-assembly',
    async generateBundle(){
      this.emitFile({type:'asset',fileName:'asset-qualification.json',source:JSON.stringify(await checkAssembly(process.cwd()))});
    },
  }],
  root:siteRoot,
  publicDir:resolve('web-assets'),
  resolve:{alias:[
    {find:'/src',replacement:resolve('src')},
    {find:'/katex',replacement:resolve('node_modules/katex/dist')},
    {find:'three/webgpu',replacement:resolve(three,'build/three.webgpu.js')},
    {find:'three/tsl',replacement:resolve(three,'build/three.tsl.js')},
    {find:'three/addons',replacement:resolve(three,'examples/jsm')},
    {find:/^three$/,replacement:resolve(three,'build/three.module.js')},
  ]},
  build:{outDir:resolve('release'),emptyOutDir:true,target:'es2022',
    rolldownOptions:{input:command==='build'?readdirSync(siteRoot).filter(name=>name.endsWith('.html')).map(name=>resolve(siteRoot,name)):undefined}},
  worker:{format:'es',plugins:()=>[rustParticlePlugin(process.cwd()),workerIdentityPlugin(process.cwd(),['src/studies/marathon/centrifuge/fuel-reference-update.ts',...particleSourceFiles,particleBinaryFile,'scientific/rust-particles/Cargo.lock','scripts/rust-particle-plugin.mjs'])]},
}));
