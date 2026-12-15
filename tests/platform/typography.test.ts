import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {execSync} from 'node:child_process';

const digest=(bytes:Uint8Array)=>createHash('sha256').update(bytes).digest('hex');

test('interface fonts are local WOFF2 resources with pinned provenance and original licenses',()=>{
 const css=readFileSync('web-assets/fonts.css','utf8');
 const sources=JSON.parse(readFileSync('web-assets/fonts/provenance.json','utf8')) as {package:string;version:string;integrity:string;assetsSha256:Record<string,string>;licenseSha256:string}[];
 assert.equal(sources.length,2);
 for(const source of sources){
  const family=source.package.split('/')[1];
  assert.equal(source.version,'5.3.0');assert.match(source.integrity,/^sha512-/);
  assert.equal(digest(readFileSync(`web-assets/fonts/${family}-OFL.txt`)),source.licenseSha256);
  for(const [name,hash]of Object.entries(source.assetsSha256)){
   const font=readFileSync(`web-assets/fonts/${name}`);
   assert.equal(font.subarray(0,4).toString(),'wOF2');assert.equal(digest(font),hash);
   assert.ok(css.includes(`url(/fonts/${name})`));
  }
 }
 assert.doesNotMatch(css,/https?:/);
 assert.match(css,/font-display: swap/);
});

// The site uses two faces: Michroma for the wordmark and headings, Space Grotesk for everything else.
// Every font declaration in site code must name only those faces, a shared token, or a generic fallback.
test('every font declaration in the site uses Michroma or Space Grotesk',()=>{
 const files=execSync("git ls-files --cached --others --exclude-standard -- 'src/**' 'web-assets/*.css' 'scripts/*' '*.html'",{encoding:'utf8'}).split('\n').filter(file=>existsSync(file)).filter(file=>/\.(css|html|ts|mjs)$/.test(file));
 const families=new Set(['michroma','space grotesk','sans-serif','system-ui','ui-sans-serif','-apple-system','segoe ui','monospace','ui-monospace','sfmono-regular','menlo','inherit']);
 const tokens=new Set(['--ap-display','--ap-sans','--ap-serif','--font-sans','--font-serif']);
 const keywords=/^(normal|italic|oblique|bold|bolder|lighter|small-caps|\/\S+|\d[\d.]*(px|em|rem|vw|%)?(\/\S+)?)$/;
 const offenders:string[]=[];
 for(const file of files){
  const text=readFileSync(file,'utf8');
  for(const match of text.matchAll(/font-family\s*[:=]\s*([^;}\n`]+)|(?<![-\w$.])font\s*:\s*([^;}\n`]+)/g)){
   const value=(match[1]??match[2]).trim();
   if(value.includes('${'))continue;
   for(const name of value.matchAll(/var\((--[\w-]+)/g))if(!tokens.has(name[1]))offenders.push(`${file}: ${value}`);
   const rest=value.replace(/var\([^()]*(\([^()]*\))?[^()]*\)/g,'').replace(/clamp\([^)]*\)/g,'').replace(/["']/g,'');
   for(const part of rest.split(',')){
    const words=part.trim().split(/\s+/).filter(word=>word&&!keywords.test(word));
    const family=words.join(' ').toLowerCase();
    if(family&&!families.has(family))offenders.push(`${file}: ${value}`);
   }
  }
 }
 assert.deepEqual(offenders,[]);
});
