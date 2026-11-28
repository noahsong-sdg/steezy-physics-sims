/** Offline cellwise comparison in the actual live conduction solver. */
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { advanceTargetConduction, type ThermalCell } from '../../src/target-conduction.ts';

const [base,output]=process.argv.slice(2);
if(!base||!output||existsSync(output))throw new Error('Supply an evidence root and a fresh output file.');
const read=(path:string)=>JSON.parse(readFileSync(path,'utf8'));
const hash=(path:string)=>createHash('sha256').update(readFileSync(path)).digest('hex');
const cases=[];
for(const material of ['copper','steel']){
 const boundPath=join(base,`charged-bound-${material}-v5-n16.json`);
 const sourcePath=join(base,`radiation-accounting-${material}-final-101/source.json`);
 const bound=read(boundPath),source=read(sourcePath),target=source.target;
 if(bound.inputSHA256[sourcePath]!==hash(sourcePath))throw new Error('The bound belongs to another source.');
 const profile=bound.appChargedCellComparison,edges:number[]=profile.edgesM;
 const cells:ThermalCell[]=edges.slice(1).map((end,i)=>({widthM:end-edges[i],
  conductivityWMK:i<8?target.filmConductivityWMK:target.backingConductivityWMK,
  volumetricHeatCapacityJm3K:i<8?target.filmHeatCapacityJm3K:target.backingHeatCapacityJm3K}));
 const contact=cells.slice(1).map((_,i)=>i===7?target.contactResistanceM2KPerW:0);
 const config={cells,contactResistanceM2KPerW:contact,coolantK:target.coolantK,
  backHeatTransferWM2K:target.backHeatTransferWM2K};
 const power:number=bound.chargedEmissionUpperW;
 const flux=cells.map(()=>power/source.beam.beamAreaM2);
 const refinements:Array<{steps:number;maximumRiseK:number;comparisonExcessK:number;
  maxEnergyResidualJm2:number;rows:Array<{timeS:number;maximumRiseK:number}>}>=[];
 for(const steps of [64,128,256]){
  const times=[...Array.from({length:steps+1},(_,i)=>10*(i/steps)**3),
   ...Array.from({length:steps},(_,i)=>10+5*((i+1)/steps)**3)];
  let upper=cells.map(()=>target.coolantK as number),moving=[...upper];
  let maximumRise=0,comparisonExcess=0,maxEnergyResidual=0;
  const rows=[];
  for(let i=1;i<times.length;i++){
   const dt=times[i]-times[i-1];
   const compared=advanceTargetConduction(config,upper,dt,flux);
   // Move the whole available source between cells; also include source-free steps.
   const movingFlux=cells.map((_,j)=>i%5!==0&&j===(i*17)%cells.length?power/source.beam.beamAreaM2:0);
   const actual=advanceTargetConduction(config,moving,dt,movingFlux);
   upper=compared.temperatureK;moving=actual.temperatureK;
   maximumRise=Math.max(maximumRise,...upper.map(t=>t-target.coolantK));
   comparisonExcess=Math.max(comparisonExcess,...moving.map((t,j)=>t-upper[j]));
   maxEnergyResidual=Math.max(maxEnergyResidual,Math.abs(compared.energyResidualJm2),Math.abs(actual.energyResidualJm2));
   rows.push({timeS:times[i],maximumRiseK:Math.max(...upper)-target.coolantK});
  }
  if(maximumRise>profile.temperatureUpperK+1e-12||comparisonExcess>1e-12||maxEnergyResidual>1e-8)
   throw new Error(`The live cell comparison failed: ${material}, ${steps}.`);
  refinements.push({steps,maximumRiseK:maximumRise,comparisonExcessK:comparisonExcess,
   maxEnergyResidualJm2:maxEnergyResidual,rows});
 }
 const differences=refinements.slice(0,-1).map((coarse,i)=>Math.max(...coarse.rows.map((row,j)=>
  Math.abs(row.maximumRiseK-refinements[i+1].rows[2*j+1].maximumRiseK))));
 if(differences[1]>=differences[0])throw new Error(`Time refinement did not improve: ${material}.`);
 cases.push({material,qualified:false,temperatureUpperK:profile.temperatureUpperK,refinements,
  timeRefinementDifferencesK:differences,boundSHA256:hash(boundPath),sourceSHA256:hash(sourcePath)});
}
writeFileSync(output,JSON.stringify({qualified:false,cases,
 scope:'Actual live conduction solver with an offline cellwise comparison. No delayed profile is published to the app.',
 conductionSHA256:hash(new URL('../../src/target-conduction.ts',import.meta.url).pathname),
 codeSHA256:hash(new URL(import.meta.url).pathname)},null,2)+'\n');
console.log(JSON.stringify(cases.map(({material,temperatureUpperK,timeRefinementDifferencesK})=>
 ({material,temperatureUpperK,timeRefinementDifferencesK})),null,2));
