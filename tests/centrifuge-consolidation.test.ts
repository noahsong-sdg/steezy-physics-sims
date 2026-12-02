import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {JSDOM} from 'jsdom';
import {scenarioLink} from '../src/apps/marathon/state/scenario-state.js';

test('help page keeps density linear in centrifugal radial force balance',()=>{
 const doc=new JSDOM(readFileSync('scripts/how-it-works.html','utf8')).window.document;
 const balance=[...doc.querySelectorAll('.equation')].find(node=>node.textContent?.startsWith('dp/dr'))!;
 assert.ok(balance);assert.match(balance.textContent!,/^dp\/dr = ρΩ²r/);
 assert.equal(balance.querySelectorAll('var')[2].textContent,'ρ','density must not be grouped under the square');
 assert.match(balance.nextElementSibling!.textContent!,/equilibrium reference/);
 assert.match(balance.nextElementSibling!.nextElementSibling!.textContent!,/does not calculate radial fluid momentum or extraction/);
 assert.match(doc.querySelector('#physics')!.textContent!,/Optional thermal evolution/);
});
