import test from 'node:test';
import assert from 'node:assert/strict';
import {runFrameAtTime} from '../../src/studies/marathon/beam/run-playback.js';

test('playback holds solved states and switches exactly at beam shutdown',()=>{
 const times=[0,.5,1,1.1,2];
 assert.equal(runFrameAtTime(times,.999),1);assert.equal(runFrameAtTime(times,1),2);
 assert.equal(runFrameAtTime(times,-1),0);assert.equal(runFrameAtTime(times,99),4);
 assert.throws(()=>runFrameAtTime([],1));assert.throws(()=>runFrameAtTime(times,NaN));
});
