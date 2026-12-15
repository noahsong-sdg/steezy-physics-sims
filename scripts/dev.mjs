import {createServer} from 'vite';
import {rmSync} from 'node:fs';
import {renderSite} from './render-site.mjs';
import {pageDirectory} from './output-ownership.mjs';
const pages=pageDirectory('dev');
process.env.ATOM_SITE_ROOT=pages;
await renderSite(pages);
const server=await createServer();
await server.listen();server.printUrls();
async function stop(){await server.close();rmSync(pages,{recursive:true,force:true});process.exit();}
process.once('SIGINT',stop);process.once('SIGTERM',stop);
