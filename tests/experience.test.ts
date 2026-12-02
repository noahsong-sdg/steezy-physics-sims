import test from 'node:test';
import assert from 'node:assert/strict';
import {PLAY_DEFAULTS,readExperience} from '../src/apps/marathon/state/experience-state.js';
import {readFileSync} from 'node:fs';
import {JSDOM} from 'jsdom';
import type {FuelRunState} from '../src/apps/marathon/state/scenario-state.js';

test('legacy shared playground settings retain their fixed collisionless interpretation',()=>{
 const settings={field:.15,voltage:620,energy:3,massB:41};
 assert.deepEqual(readExperience('?level=1&v=1&field=.15&voltage=620&energy=3&massB=41'),
  {level:'1',settings,invalid:false});
});
test('stale, blank, nonfinite, out-of-range and off-step links restore the whole default experiment',()=>{
 for(const suffix of ['v=99&field=.2','v=1&field=','v=1&field=Infinity','v=1&field=1e999',
  'v=1&voltage=10000','v=1&voltage=401','v=1&massB=-4']){
  const state=readExperience('?level=1&'+suffix);assert.equal(state.invalid,true);assert.deepEqual(state.settings,PLAY_DEFAULTS);
 }
 assert.equal(readExperience('?level=2').level,'2');assert.equal(readExperience('?level=old').level,'2');
});
test('new sessions start at the centrifuge while implicit v1 introductory links retain their model',()=>{
 for(const search of ['', '?utm_source=shared','?level=obsolete'])assert.equal(readExperience(search).level,'2');
 assert.deepEqual(readExperience('?v=1&field=.15'),{level:'1',settings:{...PLAY_DEFAULTS,field:.15},invalid:false});
 for(const level of ['1','2','3','4'])assert.equal(readExperience('?level='+level).level,level);
});
