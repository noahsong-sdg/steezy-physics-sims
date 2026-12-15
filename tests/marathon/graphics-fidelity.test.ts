import test from 'node:test';
import assert from 'node:assert/strict';
import {geometry,DEFAULT_GEOMETRY} from '../../src/studies/marathon/reference/geometries.js';

test('spatial producers declare equal physical axes while response producers retain independent axes',()=>{
 for(const mode of ['gyro','azimuthal','poms'] as const)assert.ok(geometry(mode,{...DEFAULT_GEOMETRY,duration:1e-6}).curves.every(curve=>curve.equalAspect===true));
 assert.ok(geometry('curved',DEFAULT_GEOMETRY).curves.every(curve=>!curve.equalAspect));
});
