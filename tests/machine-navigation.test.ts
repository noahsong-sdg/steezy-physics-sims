import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {ATOM_ROUTES} from '../src/ui/shell/shell.js';

test('shared shell routes point to distinct known machines and real entry pages',()=>{
 assert.deepEqual(ATOM_ROUTES.map(route=>route.id),['gallery','centrifuge','source','smes','antares','docs']);
 for(const route of ATOM_ROUTES){const url=new URL(route.href,'https://example.org');assert.equal(url.origin,'https://example.org');assert.ok(existsSync(url.pathname==='/'?'index.html':url.pathname==='/learn.html'?'scripts/documentation-page.mjs':url.pathname.slice(1)));}
});
