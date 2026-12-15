import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {readSicTransport,type SicTransport} from '../../src/studies/antares/antares-transport.js';
import {transportBlocks,transportBlockSensitivity} from '../../src/studies/antares/transport-uncertainty.js';

const close=(a:number|null,b:number,tolerance=1e-10)=>assert.ok(a!==null&&Math.abs(a-b)<tolerance,`${a} != ${b}`);
function linearRecord():SicTransport{
 const source=readSicTransport(JSON.parse(readFileSync('web-assets/data/antares-sic-transport-l12-480ps.json','utf8')));
 // Unit area and analytic gradients ±2 K/Å with power4/1602.176634 eV/ps imply κ=1.
 const power=4/1602.176634;
 return {...source,parameters:{...source.parameters,box_lengths_A:[1,1,24]},
  energy:Array.from({length:161},(_,i)=>[i/10,power*i/10,-power*i/10,0]),
  profiles:Array.from({length:16},(_,i)=>({endTimePs:i+1,values:Array.from({length:24},(_,bin)=>[bin+.5,1500+(bin<12?-2:2)*(bin+.5)])}))};
}
test('matched blocks recover independently specified Fourier-law units and exact linear fits',()=>{
 const data=linearRecord(),result=transportBlocks(data,4);
 assert.equal(result.blocks.length,4);
 for(const block of result.blocks){close(block.conductivity,1);close(block.gradients[0],-2);close(block.gradients[1],2);close(block.powerImbalance,0);}
 close(result.blockMean,1);close(result.standardError,0);close(result.pooledEstimate,1);close(result.jackknifeSE,0);
 assert.deepEqual(result.blocks.map(b=>[b.startPs,b.endPs]),[[0,4],[4,8],[8,12],[12,16]]);
});
test('block resampling keeps correlated reservoir and gradient changes together',()=>{
 const data=linearRecord();
 // Gradients vary by whole block. The estimator of means and mean of ratios differ.
 data.profiles=data.profiles.map((profile,i)=>({...profile,values:profile.values.map(([z,t])=>[z,1500+(t-1500)*(i<8?1:2)])}));
 const result=transportBlocks(data,4);
 close(result.blockMean,.75);close(result.pooledEstimate,2/3);
 assert.ok(result.standardError!>0&&result.jackknifeSE!>0);close(result.halfChange,-.5);
 assert.equal(result.blocks[0].branches.length,2);
});
test('whole-block jackknife preserves covariance when power and gradients change together',()=>{
 const data=linearRecord(),power=4/1602.176634;
 data.energy=data.energy.map(([t])=>{const e=power*(Math.min(t,8)+2*Math.max(0,t-8));return [t,e,-e,0];});
 data.profiles=data.profiles.map((p,i)=>({...p,values:p.values.map(([z,t])=>[z,1500+(t-1500)*(i<8?1:2)])}));
 const result=transportBlocks(data,4);
 close(result.pooledEstimate,1);close(result.jackknifeSE,0);close(result.blockMean,1);
});
test('flat gradients remain undefined rather than producing finite uncertainty',()=>{
 const data=linearRecord();data.profiles.forEach(p=>p.values.forEach(v=>{v[1]=1500;}));
 const result=transportBlocks(data,4);
 assert.equal(result.blockMean,null);assert.equal(result.standardError,null);assert.equal(result.pooledEstimate,null);assert.equal(result.jackknifeSE,null);
});
test('incomplete time blocks and missing energy endpoints cannot masquerade as matched estimates',()=>{
 const data=linearRecord();assert.throws(()=>transportBlocks(data,3),RangeError);
 data.energy.shift();assert.throws(()=>transportBlocks(data,4),RangeError);
 const stale=linearRecord();stale.profiles[4].endTimePs+=.1;assert.throws(()=>transportBlocks(stale,4),RangeError);
});
test('selected public raw record reproduces the declared conductivity and sensitivity inventory',()=>{
 const data=readSicTransport(JSON.parse(readFileSync('web-assets/data/antares-sic-transport-l12-480ps.json','utf8')));
 const result=transportBlocks(data,data.profiles.length/4);
 assert.equal(result.blocks.length,4);
 for(const [i,block] of result.blocks.entries())close(block.conductivity,data.analysis.block_conductivities_W_per_mK[i]!,2e-5);
 const sensitivity=transportBlockSensitivity(data);assert.deepEqual(sensitivity.map(s=>s.blocks.length),[16,8,4]);
 for(const study of sensitivity)close(study.blocks.at(-1)!.endPs,480);
});

test('same-sign baths and gradients remain visible as direction failures without censoring estimates',()=>{
 const data=linearRecord();data.energy=data.energy.map(([t,h])=>[t,-h,-h,0]);
 data.profiles.forEach(p=>p.values.forEach(v=>{v[1]=1500+2*v[0];}));
 const result=transportBlocks(data,4);
 close(result.blockMean,1);
 for(const block of result.blocks){assert.equal(block.direction.heatFlow,false);assert.equal(block.direction.oppositeBranches,false);assert.equal(block.direction.expectedBranches,false);assert.ok(block.reservoirSlopes.every(s=>s<0));}
});
test('opposite but reversed branches are flagged and cancelling pooled gradients have no jackknife error',()=>{
 const data=linearRecord();data.profiles=data.profiles.map((p,i)=>({...p,values:p.values.map(([z,t])=>[z,1500+(t-1500)*(i<8?1:-1)])}));
 const result=transportBlocks(data,4);close(result.blockMean,1);
 assert.equal(result.blocks.filter(b=>b.direction.oppositeBranches).length,4);
 assert.equal(result.blocks.filter(b=>b.direction.expectedBranches).length,2);
 assert.equal(result.pooledEstimate,null);assert.equal(result.jackknifeSE,null);
});
test('zero reservoir power is not a measured conductivity or a zero-error result',()=>{
 const data=linearRecord();data.energy.forEach(row=>{row[1]=row[2]=0;});
 const result=transportBlocks(data,4);
 assert.equal(result.blockMean,null);assert.equal(result.standardError,null);assert.equal(result.pooledEstimate,null);assert.equal(result.jackknifeSE,null);
 assert.ok(result.blocks.every(b=>b.powerImbalance===null&&!b.direction.heatFlow));
});
