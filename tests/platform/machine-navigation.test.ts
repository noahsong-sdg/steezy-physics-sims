import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {ATOM_TABS,STUDIES,WHY_PAGE,STUDY_CATALOG} from '../../src/platform/shell/catalog.js';
import {siteRouteNames} from '../../scripts/render-site.mjs';

const entry=(href:string)=>{
 const url=new URL(href,'https://example.org');
 assert.equal(url.origin,'https://example.org');
 return url.pathname==='/'?'index.html':url.pathname.slice(1);
};

test('every catalog destination belongs to the unique delivered route inventory',()=>{
 const inventory=siteRouteNames();
 const routes=new Set(inventory);
 assert.equal(routes.size,inventory.length);
 assert.equal(new Set(STUDY_CATALOG.map(study=>study.id)).size,STUDY_CATALOG.length);
 assert.equal(new Set(STUDY_CATALOG.map(study=>study.href)).size,STUDY_CATALOG.length);
 for(const route of [...ATOM_TABS,...STUDY_CATALOG,WHY_PAGE])assert.ok(routes.has(entry(route.href)),route.href);
});

test('study lookup and collection descriptors share one resource owner',()=>{
 assert.equal(Object.keys(STUDIES).length,STUDY_CATALOG.length);
 for(const study of STUDY_CATALOG){
  assert.equal(STUDIES[study.id],study);
  assert.ok(existsSync(`web-assets${study.image}`),study.image);
 }
});
