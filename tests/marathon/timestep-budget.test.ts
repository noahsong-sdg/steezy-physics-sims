import test from 'node:test';
import assert from 'node:assert/strict';
import {simulate,DEFAULT_CONFIG} from '../../src/studies/marathon/reference/physics.js';

test('offered 8ns resolves the supported high charge/mass orbit point without weakening budgets',()=>{
 const c={...DEFAULT_CONFIG,particlesPerSpecies:1,magneticT:.25,species:[{massU:20,chargeState:3},{massU:84,chargeState:1}]};
 assert.throws(()=>simulate({...c,dt:1e-8}),/Timestep must resolve/);

 assert.doesNotThrow(()=>simulate({...c,dt:8e-9}));
});
