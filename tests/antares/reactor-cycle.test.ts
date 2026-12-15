import test from 'node:test';
import assert from 'node:assert/strict';
import {DEFAULT_CYCLE,NITROGEN,recuperatedCycle} from '../../src/studies/antares/reactor-cycle.js';
const close=(a:number,b:number,tol=1e-8)=>assert.ok(Math.abs(a-b)<=tol*Math.max(1,Math.abs(b)),`${a} != ${b}`);
const ideal={...DEFAULT_CYCLE,compressorEfficiency:1,turbineEfficiency:1,recuperatorLoss:0,heaterLoss:0,coolerLoss:0,effectiveness:0};
test('MIT ideal Brayton efficiency and maximum-specific-work condition',()=>{
 const p={...ideal,hotK:1200,ratio:2**3.5},r=recuperatedCycle(p);
 close(r.states[1].temperatureK,600);close(r.states[4].temperatureK,600);
 close(r.netW,p.massKgS*NITROGEN.cp*300);close(r.efficiency,.5);
 close(r.efficiency,1-p.ratio**(-(NITROGEN.gamma-1)/NITROGEN.gamma));
 assert.ok(recuperatedCycle({...p,ratio:p.ratio*.95}).netW<r.netW);
 assert.ok(recuperatedCycle({...p,ratio:p.ratio*1.05}).netW<r.netW);
});
test('recuperation changes external heat and rejection equally without inventing shaft work',()=>{
 const a=recuperatedCycle({...DEFAULT_CYCLE,effectiveness:0}),b=recuperatedCycle(DEFAULT_CYCLE);
 close(a.netW,b.netW);close(a.heatW-b.heatW,b.recoveredW);close(a.rejectedW-b.rejectedW,b.recoveredW);
 assert.ok(b.efficiency>a.efficiency);close(b.balanceW,0);
});
test('recuperator bypass prevents reverse heat flow at high compression ratio',()=>{
 const p={...DEFAULT_CYCLE,ratio:12},r=recuperatedCycle(p),bare=recuperatedCycle({...p,effectiveness:0});
 assert.equal(r.recuperationAvailable,false);assert.equal(r.recoveredW,0);close(r.heatW,bare.heatW);
});
test('component pressure drops close the loop and reduce available turbine work',()=>{
 const r=recuperatedCycle(DEFAULT_CYCLE),lossless=recuperatedCycle({...DEFAULT_CYCLE,recuperatorLoss:0,heaterLoss:0,coolerLoss:0});
 const s=r.states,p=DEFAULT_CYCLE;
 close(s[2].pressurePa,s[1].pressurePa*(1-p.recuperatorLoss));
 close(s[3].pressurePa,s[2].pressurePa*(1-p.heaterLoss));
 close(s[5].pressurePa,s[4].pressurePa*(1-p.recuperatorLoss));
 close(s[0].pressurePa,s[5].pressurePa*(1-p.coolerLoss));
 assert.ok(r.netW<lossless.netW);close(r.balanceW,0);
});
test('flow scales powers and source-temperature penalty; material limit does not alter cycle',()=>{
 const a=recuperatedCycle(DEFAULT_CYCLE),b=recuperatedCycle({...DEFAULT_CYCLE,massKgS:.2});
 for(const key of ['netW','heatW','rejectedW','recoveredW'] as const)close(b[key],2*a[key]);
 close(b.resistanceTemperatureK-DEFAULT_CYCLE.hotK,2*(a.resistanceTemperatureK-DEFAULT_CYCLE.hotK));
 close(recuperatedCycle({...DEFAULT_CYCLE,sourceResistance:0}).resistanceTemperatureK,DEFAULT_CYCLE.hotK);
 close(recuperatedCycle({...DEFAULT_CYCLE,materialLimitK:800}).netW,a.netW);
});
test('negative-work feasible loops remain visible and positive-work cases respect reversible bound',()=>{
 assert.ok(recuperatedCycle({...DEFAULT_CYCLE,hotK:900,ratio:5,compressorEfficiency:.5,turbineEfficiency:.5}).netW<0);
 for(const ratio of [1.2,2,4,8])for(const effectiveness of [0,.5,1]){
  const r=recuperatedCycle({...DEFAULT_CYCLE,ratio,effectiveness});close(r.balanceW,0);
  assert.ok(r.efficiency<=r.carnotBound+1e-12);assert.ok(r.rejectedW>=0);
 }
});
test('invalid cycle domains fail instead of drawing nonphysical results',()=>{
 for(const patch of [{ratio:1},{massKgS:0},{hotK:400,ratio:12},{effectiveness:1.1},{compressorEfficiency:0},{heaterLoss:1},{coolerLoss:.9,ratio:1.1},{hotK:NaN},{sourceResistance:-1}])assert.throws(()=>recuperatedCycle({...DEFAULT_CYCLE,...patch}),RangeError);
});
