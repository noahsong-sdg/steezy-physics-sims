import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

// These validate published numerical examples against independent arithmetic and
// retained evidence, rather than prescribing tutorial wording or DOM structure.
test('published electron charge-change example conserves stored energy',()=>{
 const source=readFileSync('docs/UNDERSTANDING-MASS-SPINNER-03.md','utf8');
 const values=[...source.matchAll(/^\| (?:Fixed Ue per nucleus|Final P per nucleus|Final electron thermal energy per nucleus|Final Te) \| ([\d.]+) eV \|$/gm)].map(match=>Number(match[1]));
 assert.equal(values.length,4);
 const ionization=5.391714996,energy=1.5*.01*10+.01*ionization,potential=.02*ionization;
 const expected=[energy,potential,energy-potential,(energy-potential)/(1.5*.02)];
 values.forEach((value,index)=>assert.ok(Math.abs(value-expected[index]!)<5e-4));
});

test('published wall-capture projection agrees with retained numerical evidence',()=>{
 const source=readFileSync('docs/UNDERSTANDING-MASS-SPINNER-04.md','utf8');
 const evidence=JSON.parse(readFileSync('tests/fixtures/extraction-wall-evidence.json','utf8'));
 const cases=evidence.finest.filter((row:{tau_s:number;width:number;wall_tau:number})=>row.tau_s===.5&&row.width===.125&&[0,1].includes(row.wall_tau));
 assert.equal(cases.length,2);
 for(const row of cases){
  assert.ok(source.includes((row.purity*100).toFixed(4)+'%'));
  assert.ok(source.includes((row.recovery*100).toFixed(4)+'%'));
  assert.ok(source.includes(row.product_rate.toFixed(6)));
 }
});
