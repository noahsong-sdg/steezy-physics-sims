import {lessonValue,type AntaresComponentId} from '../../../src/studies/antares/antares-lessons.js';

export type PlantAccountInput={heat:number;turbine:number;compressor:number;generatorEfficiency:number;plantUse:number};
/** All powers use kW. Compressor work returns to the working fluid. */
export function plantAccount(p:PlantAccountInput){
 if(Object.values(p).some(value=>!Number.isFinite(value))||p.heat<=0||p.compressor<0||p.turbine<p.compressor||p.turbine-p.compressor>p.heat||p.generatorEfficiency<0||p.generatorEfficiency>1||p.plantUse<0)throw new RangeError('Invalid plant energy account.');
 const shaft=p.turbine-p.compressor,gross=shaft*p.generatorEfficiency;
 if(p.plantUse>gross)throw new RangeError('Plant use exceeds gross electricity.');
 const cooler=p.heat-shaft,generatorLoss=shaft-gross,net=gross-p.plantUse,rejected=cooler+generatorLoss+p.plantUse;
 return {shaft,gross,cooler,generatorLoss,net,rejected,residual:p.heat-net-rejected};
}
export const PLANT_ACCOUNT_CASES:readonly PlantAccountInput[]=[
 {heat:100,turbine:40,compressor:15,generatorEfficiency:.9,plantUse:5},
 {heat:120,turbine:50,compressor:18,generatorEfficiency:.92,plantUse:8},
 {heat:80,turbine:32,compressor:12,generatorEfficiency:.85,plantUse:3},
];
type Decision={inputs:readonly [number,number];costs:readonly [number,number];costName:string;costUnit:string;limits:readonly [number,number];budgets:readonly [number,number];direction:'minimum'|'maximum';metric:string;unit:string;measure?:'input';boundary:string;failure:string;evidence:string};
/** Second constraints are supplied examples, not calculated hardware properties. */
export const COMPONENT_DECISIONS:Record<AntaresComponentId,Decision>={
 shield:{inputs:[2,4],costs:[20,40],costName:'Assumed shield mass',costUnit:'kg',limits:[.15,.03],budgets:[30,50],direction:'maximum',metric:'Uncollided fraction',unit:'',boundary:'Compare attenuation and mass together. Neither candidate establishes outside dose.',failure:'Streaming through a penetration can defeat a bulk-thickness argument.',evidence:'Energy-dependent transport, penetrations, scattered radiation, and dose measurements.'},
 drums:{inputs:[.995,.98],costs:[1,2],costName:'Assumed absorber allocation',costUnit:'relative units',limits:[.95,.8],budgets:[1.5,3],direction:'maximum',metric:'Population ratio after 20 generations',unit:'',boundary:'These supplied k values are analysis cases, not physical drum angles or shutdown margins.',failure:'Insufficient control authority can prevent the required neutron population decrease.',evidence:'Neutron transport, measured control worth, timing, and feedback coefficients.'},
 core:{inputs:[25,100],costs:[20,40],costName:'Assumed material cost',costUnit:'relative units',limits:[.5,.15],budgets:[30,50],direction:'maximum',metric:'Slab temperature difference',unit:'K',boundary:'Both candidates are assumed to meet the same containment requirement. Conductivity alone cannot establish containment.',failure:'A coating defect can compromise retention even when heat conduction is sufficient.',evidence:'Temperature-dependent properties, irradiation tests, interfaces, and coating-integrity evidence.'},
 pipes:{inputs:[400,900],costs:[20,40],costName:'Assumed installed mass',costUnit:'kg',limits:[350,800],budgets:[30,50],direction:'minimum',metric:'Assumed transferable heat',unit:'W',measure:'input',boundary:'Heat capacities and mass are supplied assumptions. The lesson calculates necessary vapor flow, not capacity.',failure:'Insufficient liquid return can cause evaporator dryout.',evidence:'Capillary pressure, return losses, orientation, startup, and heat-transfer capacity tests.'},
 exchanger:{inputs:[.01,.002],costs:[2,6],costName:'Assumed gas pressure loss',costUnit:'kPa',limits:[12,3],budgets:[3,7],direction:'maximum',metric:'Temperature difference at 1,000 W',unit:'K',boundary:'Pressure loss is a supplied constraint. This resistance equation does not calculate it.',failure:'Excessive pressure loss can consume the benefit through more compressor work.',evidence:'Gas flow, heat-transfer area, wall properties, and pressure-loss measurements.'},
 cycle:{inputs:[600,1000],costs:[600,1000],costName:'Required source temperature',costUnit:'K',limits:[45,60],budgets:[650,1100],direction:'minimum',metric:'Reversible efficiency bound',unit:'%',boundary:'This screens reservoir assumptions only. A higher bound does not establish a better real Brayton cycle.',failure:'A source temperature limit can rule out the higher-temperature assumption.',evidence:'Compressor and turbine maps, pressure losses, recuperator performance, and material limits.'},
 power:{inputs:[80,95],costs:[2,4],costName:'Assumed equipment cost',costUnit:'relative units',limits:[750,900],budgets:[3,5],direction:'minimum',metric:'Delivered electrical power',unit:'W',boundary:'Input stays at 1,000 W. Plant loads remain outside this component equation.',failure:'Equipment heat or a protection fault can restrict electrical delivery.',evidence:'Efficiency maps, cooling capacity, voltage range, protection, and load-response tests.'},
};
export function decisionCase(id:AntaresComponentId,index:number){
 const d=COMPONENT_DECISIONS[id];
 if(!d||!Number.isInteger(index)||index<0||index>1)throw new RangeError('Unknown component decision case.');
 const limit=d.limits[index],budget=d.budgets[index];
 const candidates=d.inputs.map((input,i)=>{const output=d.measure==='input'?input:lessonValue(id,input),meetsMetric=d.direction==='maximum'?output<=limit:output>=limit;return {input,output,cost:d.costs[i],feasible:meetsMetric&&d.costs[i]<=budget};});
 return {...d,limit,budget,candidates};
}
