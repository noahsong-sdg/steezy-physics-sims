import test from 'node:test';
import assert from 'node:assert/strict';
import {lessonValue} from '../../src/studies/antares/antares-lessons.js';
import {REACTOR_CHAPTERS} from '../../src/studies/antares/antares-chapters.js';

test('worked reactor cases stay within the teaching domains and preserve their physical units',()=>{
 for(const [id,c] of Object.entries(REACTOR_CHAPTERS))for(const x of c.cases)assert.ok(Number.isFinite(lessonValue(id as keyof typeof REACTOR_CHAPTERS,x)));
 assert.equal(lessonValue('core',50),.2);assert.equal(lessonValue('core',25),.4);
 assert.equal(lessonValue('pipes',500),125);assert.equal(lessonValue('pipes',1000),250);
 assert.ok(Math.abs(lessonValue('cycle',900)-200/3)<1e-12);assert.equal(lessonValue('cycle',1200),75);
});
