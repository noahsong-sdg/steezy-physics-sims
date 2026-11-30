/** Matched annular current-solver check with synthetic Drude inputs. */
import {writeFileSync,mkdirSync} from 'node:fs';
import {createFuelCurrentSolver} from '../src/fuel-current';
const directory=process.argv[2],tolerance=Number(process.argv[3]);
if(!directory||process.argv.length!==4||!Number.isFinite(tolerance))throw new Error('Supply one new output directory and explicit solver tolerance.');
mkdirSync(directory,{recursive:false});
const ri=.036,ro=.12,length=.8,e=1.602176634e-19,me=9.1093837139e-31;
const rows:string[]=['current_a,omega_rad_s,magnetic_t,sigma0_s_m,radial_cells,current_error_a,potential_error_v,heat_error_w,torque_error_nm,mechanical_error_w,electrode_error_w,energy_residual_w'];
for(const current of [-.03,0,.03])for(const omega of [-10000,0,10000])for(const b of [0,.05,.5])for(const sigma0 of [.1,1,10])for(const nr of [4,16,64]){
 const beta=e*b/(me*1e10),p=sigma0/(1+beta*beta),resistance=Math.log(ro/ri)/(2*Math.PI*length*p);
 const voltage=current*resistance-omega*b*(ro*ro-ri*ri)/2,torque=-current*b*(ro*ro-ri*ri)/2;
 const r=Array.from({length:nr+1},(_,i)=>ri+(ro-ri)*i/nr),z=[0,length/2,length],n=nr*2;
 const result=createFuelCurrentSolver({radialEdgesM:r,axialEdgesM:z,sigmaPerpSM:Array(n).fill(p),sigmaParallelSM:Array(n).fill(sigma0),
  magneticT:b,innerVoltageV:[voltage,voltage],outerVoltageV:[0,0],
  lowerVoltageV:Array(nr).fill(null),upperVoltageV:Array(nr).fill(null)},tolerance)(Array(n).fill(omega));
 const outerCurrent=result.boundaryCurrentsA[1]+result.boundaryCurrentsA[3];
 const potentialError=Math.max(...result.potentialV.map((value,index)=>{
  const i=index%nr,rc=Math.sqrt((r[i]**2+r[i+1]**2)/2);
  const expected=current*Math.log(ro/rc)/(2*Math.PI*length*p)-omega*b*(ro*ro-rc*rc)/2;
  return Math.abs(value-expected);
 }));
 const values=[current,omega,b,sigma0,nr,Math.abs(outerCurrent-current),potentialError,
  Math.abs(result.jouleW-current*current*resistance),Math.abs(result.torqueNm.reduce((a,b)=>a+b,0)-torque),
  Math.abs(result.mechanicalW-omega*torque),Math.abs(result.electrodePowerW-current*voltage),result.energyResidualW];
 rows.push(values.join(','));
}
writeFileSync(`${directory}/typescript.csv`,rows.join('\n')+'\n');
writeFileSync(`${directory}/settings.json`,JSON.stringify({relativeTolerance:tolerance,rows:rows.length-1})+'\n');
