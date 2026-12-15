import {preview} from 'vite';
import {cpSync,rmSync} from 'node:fs';
import {acquireRelease,pageDirectory} from './output-ownership.mjs';
const pages=pageDirectory('browser'),release=acquireRelease();
try{cpSync('release',pages+'/release',{recursive:true});}finally{release();}
const server=await preview({build:{outDir:pages+'/release'},preview:{host:'127.0.0.1',port:4173,strictPort:true}});
async function stop(){await new Promise(resolve=>server.httpServer.close(resolve));rmSync(pages,{recursive:true,force:true});process.exit();}
process.once('SIGINT',stop);process.once('SIGTERM',stop);
