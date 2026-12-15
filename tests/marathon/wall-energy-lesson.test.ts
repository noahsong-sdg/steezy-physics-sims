import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const source=readFileSync('docs/UNDERSTANDING-MASS-SPINNER-03.md','utf8');

test('authored wall-energy example conserves laboratory energy, mechanical work and heat',()=>{
 const values=['Laboratory energy transfer','Wall mechanical power','Wall-frame heat'].map(label=>Number(new RegExp(`\\| ${label} \\| ([\\d.]+) W/m²`).exec(source)![1]));
 const mass=7*1.66053906892e-27,flux=1e20,gasSpeed=1000,wallSpeed=500;
 const expected=[.5*mass*flux*(gasSpeed**2-wallSpeed**2),wallSpeed*mass*flux*(gasSpeed-wallSpeed),.5*mass*flux*(gasSpeed-wallSpeed)**2];
 values.forEach((value,i)=>assert.ok(Math.abs(value-expected[i]!)<5e-6));
 assert.ok(Math.abs(values[0]!-values[1]!-values[2]!)<1e-5);
});

test('authored collisionless comparison retains its independent survival reference',()=>{
 const value=(label:string)=>Number(new RegExp(`\\| ${label} \\| ([\\d.]+)%`).exec(source)![1]);
 const box=value('Fixed-Maxwellian surviving atom fraction')/100;
 assert.ok(Math.abs(box-Math.exp(-(2+2/(20/3))*2/Math.sqrt(2*Math.PI)))<5e-7);
 assert.equal(value('Ballistic surviving atom fraction'),8.4339);
});
