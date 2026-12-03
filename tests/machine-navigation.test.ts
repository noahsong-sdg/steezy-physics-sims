import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import {ATOM_TABS,STUDIES,WHY_PAGE} from '../src/ui/shell/shell.js';

const entry=(href:string)=>{const url=new URL(href,'https://example.org');assert.equal(url.origin,'https://example.org');return url.pathname==='/'?'index.html':url.pathname==='/learn.html'?'scripts/documentation-page.mjs':url.pathname.slice(1);};

test('the header has exactly two tabs and every study points to a real entry page',()=>{
 assert.deepEqual(ATOM_TABS.map(tab=>tab.label),['Collection','Docs']);
 for(const tab of ATOM_TABS)assert.ok(existsSync(entry(tab.href)),tab.href);
 for(const study of Object.values(STUDIES))assert.ok(existsSync(entry(study.href)),study.href);
});

test('the collection links every study once, each with its own colour',()=>{
 const html=readFileSync('index.html','utf8');
 const panels=[...html.matchAll(/<li class="gallery-panel" data-study="([a-z]+)">\s*<a href="([^"]+)"/g)];
 assert.deepEqual(panels.map(p=>p[1]).sort(),Object.keys(STUDIES).sort());
 for(const [,id,href] of panels)assert.equal(href,STUDIES[id as keyof typeof STUDIES].href);
 const tokens=readFileSync('src/ui/shell/tokens.css','utf8');
 const colours=Object.keys(STUDIES).map(id=>tokens.match(new RegExp(`--ap-${id}:\\s*(#[0-9a-f]{6})`))?.[1]);
 assert.equal(new Set(colours).size,colours.length);
});

test('the why page exists and keeps the author\'s note word for word',()=>{
 assert.equal(WHY_PAGE.href,'/why.html');
 const html=readFileSync(entry(WHY_PAGE.href),'utf8');
 assert.ok(html.includes('i am interested in how 20th century physics can be applied to modernity. a number of really cool companies are building really cool things, and i wanted to learn more about each one! i had agents slop up some renders and simulative experiments to get a modicum of intuition about what is happening, in addition to papers i read.'));
});
