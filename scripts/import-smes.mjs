// Make smes.html and web-assets/smes from a built SMES study page.
// Usage: node scripts/import-smes.mjs <smes site directory>
import {readFileSync,writeFileSync,mkdirSync,copyFileSync} from 'node:fs';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
const site=process.argv[2];assert.ok(site,'Give the SMES site directory.');
let page=readFileSync(resolve(site,'index.html'),'utf8');
/** Replace text that must occur one time. @param {string|RegExp} from @param {string} to */
function swap(from,to){
 const count=typeof from==='string'?page.split(from).length-1:[...page.matchAll(new RegExp(from.source,'g'))].length;
 assert.equal(count,1,`Expected one match: ${from}`);page=page.replace(from,()=>to);
}
swap('<title>SMES Learning Laboratory</title>','<title>SMES storage · Mass Spinner</title>');
swap('<meta name="claude:viewport-fit-sides" content="cover">\n','');
swap(/<link rel="preconnect"[\s\S]*?rel="stylesheet" href="https:\/\/fonts\.googleapis\.com[^>]*>/,'<link rel="stylesheet" href="/fonts.css">');
swap(/<header><a class="brand"[\s\S]*?<\/span>\s*<nav aria-label="Views">/,'<header><a class="brand" href="/">Mass Spinner</a><nav id="machine-navigation" aria-label="Select a machine"></nav><nav aria-label="Views">');
swap('<a href="#machine">Machine</a>','<a href="#machine">Overview</a>');
// Give --rerun while the study calculates its cost results again. The notice then shows on each view.
if(process.argv[3]==='--rerun')swap('<main>','<main><p class="rerun-notice" role="note"><strong>The cost results are in a new run.</strong> An audit found errors in the cost code. The cost values on this page come from the code before the corrections. Do not use them.</p>');
swap('</body>','<script type="module" src="/src/smes-ui.ts"></script>\n</body>');
const media=[...new Set([...page.matchAll(/(?:src|poster)="media\/([^"]+)"/g)].map(match=>match[1]))];
page=page.replace(/(src|poster)="media\//g,'$1="/smes/');
assert.doesNotMatch(page,/4\.4 mm|132 kN|quench\.jpg|\/Users\/|127\.0\.0\.1|localhost|frontier-explorer|fonts\.googleapis/);
mkdirSync('web-assets/smes',{recursive:true});
for(const name of media)copyFileSync(resolve(site,'media',name),resolve('web-assets/smes',name));
writeFileSync('smes.html',page);
console.log(`smes.html ${Math.round(page.length/1024)} KB, ${media.length} media files`);
