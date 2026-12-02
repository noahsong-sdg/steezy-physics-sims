import {createRequire} from 'node:module';
import {dirname,resolve} from 'node:path';
import {workerIdentityPlugin} from './scripts/worker-identity-plugin.mjs';
import {equilibriumIdentityPlugin} from './scripts/equilibrium-identity-plugin.mjs';
import {execFileSync} from 'node:child_process';
const require=createRequire(import.meta.url);
const three=resolve(dirname(require.resolve('three')),'..');
export default {
  define:{__BEAM_SOURCE_REVISION__:JSON.stringify(execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim())},
  plugins:[equilibriumIdentityPlugin(process.cwd()),{name:'antares-subpages',
  /** @param {import('vite').ViteDevServer} server */
  configureServer(server){server.middlewares.use((req,_res,next)=>{if(/^\/antares-(reactor|materials|accelerator)(\.html)?(?:\?|$)/.test(req.url??''))req.url='/antares.html';next();});},
 }],
  publicDir:'web-assets',
  resolve:{alias:[
    {find:'three/webgpu',replacement:resolve(three,'build/three.webgpu.js')},
    {find:'three/tsl',replacement:resolve(three,'build/three.tsl.js')},
    {find:'three/addons',replacement:resolve(three,'examples/jsm')},
    {find:/^three$/,replacement:resolve(three,'build/three.module.js')},
  ]},
  build:{outDir:'release',emptyOutDir:true,target:'es2022',
    rollupOptions:{input:{main:resolve('index.html'),antares:resolve('antares.html'),laurelin:resolve('laurelin.html')}}},
  worker:{format:'es',plugins:()=>[workerIdentityPlugin(process.cwd(),['src/fuel-reference-update.ts'])]},
};
