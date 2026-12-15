/** Steady radial conduction: uniformly heated kernel, passive shells, external convection. */
export type Coating={name:string;outerM:number;conductivity:number;contactM2KW:number};
export type TrisoInput={kernelM:number;kernelConductivity:number;heatW:number;coolantK:number;filmWm2K:number;layers:Coating[]};
export const DEFAULT_TRISO:TrisoInput={kernelM:.00025,kernelConductivity:3,heatW:.05,coolantK:900,filmWm2K:3000,layers:[{name:'Buffer',outerM:.00035,conductivity:1,contactM2KW:0},{name:'Inner pyrocarbon',outerM:.00039,conductivity:4,contactM2KW:0},{name:'Silicon carbide',outerM:.000425,conductivity:20,contactM2KW:0},{name:'Outer pyrocarbon',outerM:.000465,conductivity:4,contactM2KW:0}]};
export function sphericalResistance(innerM:number,outerM:number,conductivity:number){
 if(![innerM,outerM,conductivity].every(Number.isFinite)||innerM<=0||outerM<=innerM||conductivity<=0)throw new RangeError('A spherical layer requires positive conductivity and increasing positive radii.');
 return (outerM-innerM)/(4*Math.PI*conductivity*innerM*outerM);
}
export function trisoTemperatures(p:TrisoInput){
 if(![p.kernelM,p.kernelConductivity,p.coolantK,p.filmWm2K].every(v=>Number.isFinite(v)&&v>0)||!Number.isFinite(p.heatW)||p.heatW<0)throw new RangeError('Kernel, conductivity, temperature and film coefficient must be positive; heat must be nonnegative.');
 if(!p.layers.length)throw new RangeError('Supply at least one coating.');
 let radius=p.kernelM;
 const resistances=p.layers.map(layer=>{
  if(!Number.isFinite(layer.contactM2KW)||layer.contactM2KW<0)throw new RangeError('Contact resistance must be nonnegative.');
  const innerM=radius,resistance=sphericalResistance(innerM,layer.outerM,layer.conductivity),contact=layer.contactM2KW/(4*Math.PI*innerM**2);radius=layer.outerM;
  return {...layer,innerM,resistance,contact};
 });
 const filmResistance=1/(4*Math.PI*radius**2*p.filmWm2K),outerK=p.coolantK+p.heatW*filmResistance;
 let temperature=outerK;
 const layers=[...resistances].reverse().map(layer=>{
  const outerK=temperature,innerK=outerK+p.heatW*layer.resistance,upstreamK=innerK+p.heatW*layer.contact;temperature=upstreamK;
  return {...layer,outerK,innerK,upstreamK};
 }).reverse();
 const kernelSurfaceK=temperature,centerK=kernelSurfaceK+p.heatW/(8*Math.PI*p.kernelConductivity*p.kernelM);
 const profile=[{radiusM:0,temperatureK:centerK},{radiusM:p.kernelM,temperatureK:kernelSurfaceK}];
 for(const layer of layers){profile.push({radiusM:layer.innerM,temperatureK:layer.innerK},{radiusM:layer.outerM,temperatureK:layer.outerK});}
 const totalResistance=filmResistance+resistances.reduce((sum,l)=>sum+l.resistance+l.contact,0)+1/(8*Math.PI*p.kernelConductivity*p.kernelM);
 return {layers,profile,outerK,kernelSurfaceK,centerK,filmResistance,totalResistance,heatDensityWm3:p.heatW/(4*Math.PI*p.kernelM**3/3),balanceK:centerK-p.coolantK-p.heatW*totalResistance};
}
