import test from 'node:test';
import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
import {DEFAULT_FUEL_CENTRIFUGE} from '../src/apps/marathon/centrifuge/fuel-centrifuge.ts';
import {setupGuideReader} from '../src/apps/marathon/course/guide-reader.js';
import {equilibriumPage} from '../scripts/equilibrium-page.mjs';
import {readFileSync} from 'node:fs';

function freeze<T>(value:T):T{
 if(value&&typeof value==='object'){Object.values(value).forEach(freeze);Object.freeze(value);}return value;
}

test('published equation page renders math',()=>{
 const page=equilibriumPage(readFileSync('docs/EQUILIBRIUM-COMPOSITION.md','utf8'));assert.match(page,/class="katex/);assert.doesNotMatch(page,/```math|katex-error/);
 assert.match(page,/try=equilibrium/);assert.match(page,/do not\s+give continuous extraction yields/);
});
function accepted(){
 return freeze({config:{...DEFAULT_FUEL_CENTRIFUGE},samples:[{neutralRadS:6000}]});
}
