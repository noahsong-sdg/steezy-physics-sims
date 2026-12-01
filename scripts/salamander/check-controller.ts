import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {simulateCoupledTarget,DEFAULT_COUPLED_TARGET} from '../../src/coupled-target.js';
import {DEFAULT_FUSION_BEAM} from '../../src/fusion-reactor.js';

const root=process.argv[2],meshes=(process.argv[3]??'16,32').split(',').map(Number);
const tolerance=Number(process.argv[4]??1e-7);
const absoluteTolerance=Number(process.argv[5]??1e-8);
const radiationBacking=process.argv[6] as 'copper'|'stainless316'|undefined;
const prefix=radiationBacking?`controller-live-${radiationBacking}`:'controller-isotope';
const beam={...DEFAULT_FUSION_BEAM,stoppingModel:'geant4-bragg' as const,materialColumnM2:1e21,targetColumnM2:1e21};
type Row={time:number;maximum_rise:number;back_rise:number};
const references=Object.fromEntries(['copper','stainless316'].map(backing=>[backing,
 JSON.parse(readFileSync(`${root}/thermal-graded-${backing}-n128-steps4000-envelope0/rows.json`,'utf8')) as Row[]]));
const hashes=Object.fromEntries(['coupled-target.ts','target-isotopes.ts','target-conduction.ts','target-radiation.ts'].map(name=>
 [name,createHash('sha256').update(readFileSync(new URL(`../../src/${name}`,import.meta.url))).digest('hex')]));
const radiationDataSHA256=createHash('sha256').update(readFileSync(new URL('../../web-assets/marathon-reference/salamander-beam-target.json',import.meta.url))).digest('hex');
let failed=false;
for(const backingCells of meshes){
 const config={...DEFAULT_COUPLED_TARGET,backingCells,relativeTolerance:tolerance,absoluteTolerance,maxAdaptiveAttempts:200000,
  ...(radiationBacking?{radiationBacking}:{})};
 const trace:Row[]=[],started=performance.now();
 let result;
 try{
  result=simulateCoupledTarget(beam,config,(time,temperature)=>{
   const width=config.backingThicknessM*(2*backingCells-1)/backingCells**2;
   trace.push({time,maximum_rise:Math.max(...temperature)-config.coolantK,
    back_rise:(temperature.at(-1)!-config.coolantK)/(1+config.backHeatTransferWM2K*width/(2*config.backingConductivityWMK))});
   if(trace.length%20000===0)console.log({backingCells,observations:trace.length,time});
  });
 }catch(error){
  const record={beam,config,hashes,radiationDataSHA256,error:String(error),seconds:(performance.now()-started)/1000};
  writeFileSync(`${root}/${prefix}-n${backingCells}-rtol${tolerance}-atol${absoluteTolerance}.json`,JSON.stringify(record,null,2)+'\n');
  console.log(record);failed=true;continue;
 }
 const comparisons=Object.fromEntries(Object.entries(references).map(([backing,reference])=>{
  let j=0,errorK=0,worstTimeS=0;
  for(const row of trace){
   while(j+1<reference.length-1&&reference[j+1].time<row.time)j++;
   const a=reference[j],b=reference[j+1],fraction=(row.time-a.time)/(b.time-a.time);
   for(const key of ['maximum_rise','back_rise'] as const){
    const error=Math.abs(row[key]-a[key]-fraction*(b[key]-a[key]));
    if(error>errorK){errorK=error;worstTimeS=row.time;}
   }
  }
  return [backing,{errorK,worstTimeS,passed:errorK<.001}];
 }));
 const record={beam,config,hashes,radiationDataSHA256,result,trace,comparisons,seconds:(performance.now()-started)/1000};
 writeFileSync(`${root}/${prefix}-n${backingCells}-rtol${tolerance}-atol${absoluteTolerance}.json`,JSON.stringify(record)+'\n');
 console.log({backingCells,comparisons,seconds:record.seconds,solver:result.solver});
 if(Object.values(comparisons).some(c=>!c.passed))failed=true;
}
if(failed)process.exitCode=1;
