import test from 'node:test';
import assert from 'node:assert/strict';
import {equilibriumPage} from '../../src/studies/marathon/course/readers/equilibrium-page.mjs';
import {readFileSync} from 'node:fs';

test('published equation page renders math',()=>{
 const page=equilibriumPage(readFileSync('docs/EQUILIBRIUM-COMPOSITION.md','utf8'));
 assert.match(page,/class="katex/);assert.doesNotMatch(page,/```math|katex-error/);
});
