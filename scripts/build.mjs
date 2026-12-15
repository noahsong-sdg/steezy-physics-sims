import {checkScenarioValidator} from './generate-scenario-validator.mjs';
import {renderSite} from './render-site.mjs';
import {build} from 'vite';
import {releaseSource} from './release-source.mjs';
import {writeFileSync} from 'node:fs';
import {rmSync} from 'node:fs';
import {acquireRelease,pageDirectory} from './output-ownership.mjs';
await checkScenarioValidator();
const release=acquireRelease(),pages=pageDirectory('build');
try{
 process.env.ATOM_SITE_ROOT=pages;
 const source=releaseSource();
 await renderSite(pages);
 await build();
 if(releaseSource().producingCode.sourceHash!==source.producingCode.sourceHash)throw new Error('Source changed during build.');
 writeFileSync('release/source-state.json',JSON.stringify(source,null,2)+'\n');
}finally{rmSync(pages,{recursive:true,force:true});release();}
