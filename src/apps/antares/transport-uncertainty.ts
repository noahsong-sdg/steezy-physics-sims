import type {SicTransport} from './antares-transport.js';

/** A matched time block retains both reservoir traces and both spatial branches. */
export type TransportBlock={startPs:number;endPs:number;powerEVPerPs:number;reservoirSlopes:number[];direction:{heatFlow:boolean;oppositeBranches:boolean;expectedBranches:boolean};gradients:number[];branches:(number|null)[];conductivity:number|null;powerImbalance:number|null};
const conversion=1602.176634; // (eV / ps / Å²) / (K / Å) -> W / (m K)
const mean=(values:readonly number[])=>values.reduce((a,b)=>a+b,0)/values.length;
function slope(points:readonly number[][]){
 const x=mean(points.map(p=>p[0])),y=mean(points.map(p=>p[1]));
 const denominator=points.reduce((sum,p)=>sum+(p[0]-x)**2,0);
 if(!denominator)throw new RangeError('A fit needs distinct measurement coordinates.');
 return points.reduce((sum,p)=>sum+(p[0]-x)*(p[1]-y),0)/denominator;
}
function conductivity(power:number,gradients:readonly number[],area:number){
 const flux=power/(2*area);
 const branches=gradients.map(g=>power>0&&Math.abs(g)>1e-12?flux*conversion/Math.abs(g):null);
 return {branches,value:branches.every((k):k is number=>k!==null)?mean(branches):null};
}
/** Equal blocks preserve all profile frames; adjacent energy fits share their boundary observation. */
export function transportBlocks(data:SicTransport,framesPerBlock:number){
 const count=data.profiles.length;
 if(!Number.isInteger(framesPerBlock)||framesPerBlock<1||count%framesPerBlock||count/framesPerBlock<4)
  throw new RangeError('Use equal blocks with at least four complete blocks.');
 const area=data.parameters.box_lengths_A[0]*data.parameters.box_lengths_A[1];
 const interval=data.profiles[0].endTimePs;
 if(!(interval>0)||!data.profiles.every((p,i)=>Math.abs(p.endTimePs-(i+1)*interval)<1e-8))
  throw new RangeError('Profiles must have equal, complete time intervals.');
 const blocks:TransportBlock[]=[];
 for(let start=0;start<count;start+=framesPerBlock){
  const end=start+framesPerBlock,startPs=start*interval,endPs=end*interval;
  const energy=data.energy.filter(row=>row[0]>=startPs-1e-9&&row[0]<=endPs+1e-9);
  if(energy.length<2||Math.abs(energy[0][0]-startPs)>1e-8||Math.abs(energy.at(-1)![0]-endPs)>1e-8)
   throw new RangeError('Reservoir energy must cover the same complete time block.');
  const reservoirSlopes=[1,2].map(column=>slope(energy.map(row=>[row[0],row[column]])));
  const powers=reservoirSlopes.map(Math.abs);
  const powerEVPerPs=mean(powers);
  const frames=data.profiles.slice(start,end);
  const profile=frames[0].values.map((point,bin)=>[point[0],mean(frames.map(frame=>frame.values[bin][1]))]);
  const gradients=[slope(profile.slice(3,11)),slope(profile.slice(15,23))];
  const estimate=conductivity(powerEVPerPs,gradients,area);
  blocks.push({startPs,endPs,powerEVPerPs,reservoirSlopes,direction:{heatFlow:reservoirSlopes[0]<0&&reservoirSlopes[1]>0,oppositeBranches:gradients[0]*gradients[1]<0,expectedBranches:gradients[0]<0&&gradients[1]>0},gradients,branches:estimate.branches,conductivity:estimate.value,
   powerImbalance:powerEVPerPs>0?Math.abs(powers[0]-powers[1])/powerEVPerPs:null});
 }
 const ks=blocks.map(block=>block.conductivity),valid=ks.every((k):k is number=>k!==null&&k>0&&Number.isFinite(k));
 const blockMean=valid?mean(ks):null;
 const standardError=blockMean===null?null:Math.sqrt(ks.reduce<number>((sum,k)=>sum+(k!-blockMean)**2,0)/(blocks.length-1)/blocks.length);
 // Delete a whole matched block, not a branch or reservoir in isolation.
 const pooled=(items:TransportBlock[])=>conductivity(mean(items.map(b=>b.powerEVPerPs)),[0,1].map(i=>mean(items.map(b=>b.gradients[i]))),area).value;
 const pooledEstimate=pooled(blocks),jackknife=blocks.map((_,i)=>pooled(blocks.filter((__,j)=>i!==j)));
 const jackknifeMean=pooledEstimate!==null&&jackknife.every((k):k is number=>k!==null&&Number.isFinite(k))?mean(jackknife):null;
 const jackknifeSE=jackknifeMean===null?null:Math.sqrt((blocks.length-1)/blocks.length*jackknife.reduce<number>((sum,k)=>sum+(k!-jackknifeMean)**2,0));
 const first=ks.slice(0,ks.length/2),second=ks.slice(ks.length/2);
 const halfChange=valid&&ks.length%2===0?mean(second as number[])-mean(first as number[]):null;
 return {framesPerBlock,blockDurationPs:framesPerBlock*interval,blocks,blockMean,standardError,pooledEstimate,jackknifeSE,halfChange};
}

/** Compare 16, 8 and 4 equal blocks where the record permits exact division. */
export function transportBlockSensitivity(data:SicTransport){
 return [16,8,4].filter(n=>data.profiles.length%n===0).map(n=>transportBlocks(data,data.profiles.length/n));
}
