import {readFileSync,writeFileSync} from 'node:fs';
import {advanceTargetConduction} from '../../src/target-conduction.js';
import {splitInterfaceHeat} from '../../src/coupled-target.js';

const c=JSON.parse(readFileSync(process.argv[2],'utf8'));
const steps=Number(process.argv[3]),output=process.argv[4],n=c.cellPowerW.length/2,t=c.thermal;
const cells=c.cellPowerW.map((_:number,i:number)=>({widthM:c.edgesM[i+1]-c.edgesM[i],
 conductivityWMK:i<n?t.filmConductivityWMK:t.backingConductivityWMK,
 volumetricHeatCapacityJm3K:i<n?t.filmHeatCapacityJm3K:t.backingHeatCapacityJm3K}));
const config={cells,coolantK:t.coolantK,backHeatTransferWM2K:t.backHeatTransferWM2K};
const forcing=c.cellPowerW.map((v:number)=>v/c.areaM2);
forcing[0]+=c.frontW/c.areaM2;
const split=splitInterfaceHeat(cells[n-1].widthM/(2*cells[n-1].conductivityWMK),
 cells[n].widthM/(2*cells[n].conductivityWMK));
forcing[n-1]+=c.interfaceW/c.areaM2*split.leftFraction;
forcing[n]+=c.interfaceW/c.areaM2*split.rightFraction;
let temperature=Array(cells.length).fill(t.coolantK),coolantJ=0,depositedJ=0,residualJ=0;
const steady=advanceTargetConduction(config,temperature,1e10,forcing);
const rows=[{time:0,maximum_rise:0,back_rise:0}];
let previous=0;
for(let i=1;i<=2*steps;i++){
 const time=i<=steps?10*(i/steps)**3:10+5*((i-steps)/steps)**3;
 const result=advanceTargetConduction(config,temperature,time-previous,i<=steps?forcing:forcing.map(()=>0));
 temperature=result.temperatureK;
 coolantJ+=result.coolantJm2*c.areaM2;depositedJ+=result.depositedJm2*c.areaM2;
 residualJ+=result.energyResidualJm2*c.areaM2;
 const back=cells.length-1,h=t.backHeatTransferWM2K;
 // Reconstruct the Robin boundary temperature from its cell-centre flux.
 const backRise=(temperature[back]-t.coolantK)/(1+h*cells[back].widthM/(2*cells[back].conductivityWMK));
 if(i%Math.max(1,steps/4000)===0)rows.push({time,maximum_rise:Math.max(...temperature)-t.coolantK,back_rise:backRise});
 previous=time;
}
const storedJ=temperature.reduce((s,v,i)=>s+cells[i].widthM*cells[i].volumetricHeatCapacityJm3K*(v-t.coolantK)*c.areaM2,0);
writeFileSync(output,JSON.stringify({steps,rows,steadyMaxK:Math.max(...steady.temperatureK),
 steadyCoolantW:steady.faceFluxWM2.at(-1)!*c.areaM2,depositedJ,coolantJ,storedJ,residualJ,
 ledgerResidualJ:depositedJ-coolantJ-storedJ},null,2)+'\n');
