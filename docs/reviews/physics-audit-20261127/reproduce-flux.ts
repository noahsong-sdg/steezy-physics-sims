/** Compare the motion adapter with the solver mesh for the retained scenario. */
import {readFileSync} from 'node:fs';
import {simulateCoupledTarget,backingCellEdge,DEFAULT_COUPLED_TARGET} from '../../../src/coupled-target.js';
import {targetMotionState} from '../../../src/reactor-motion.js';
import {advanceTargetConduction} from '../../../src/target-conduction.js';

const path=process.argv[2];
if(!path)throw new Error('Supply the retained film-thermal-source.json path.');
const input=JSON.parse(readFileSync(path,'utf8')),source=input.beam;
const result=simulateCoupledTarget(source,{...DEFAULT_COUPLED_TARGET,...input.target,backingCells:64,samples:160});
const state=result.history.find(s=>s.timeS>=1)!,c=result.config,n=c.depthCells;
const edges=Array.from({length:c.backingCells+1},(_,i)=>backingCellEdge(c,i));
const cells=state.temperatureK.map((_,i)=>({
 widthM:i<n?c.filmThicknessM/n:edges[i-n+1]-edges[i-n],
 conductivityWMK:i<n?c.filmConductivityWMK:c.backingConductivityWMK,
 volumetricHeatCapacityJm3K:i<n?c.filmHeatCapacityJm3K:c.backingHeatCapacityJm3K,
}));
const correct=advanceTargetConduction({cells,coolantK:c.coolantK,backHeatTransferWM2K:c.backHeatTransferWM2K,
 contactResistanceM2KPerW:cells.slice(1).map((_,i)=>i===n-1?c.contactResistanceM2KPerW:0)},
 state.temperatureK,0,cells.map(()=>0)).faceFluxWM2;
const display=targetMotionState({result,state,source});
console.log(JSON.stringify({timeS:state.timeS,backingCells:c.backingCells,
 interfaceCorrectWM2:correct[n],interfaceDisplayedWM2:display.heatFacesWM2[n],
 firstBackingFaceCorrectWM2:correct[n+1],firstBackingFaceDisplayedWM2:display.heatFacesWM2[n+1],
 actualFirstBackingEdgeM:edges[1],displayFirstBackingEdgeM:display.heatGeometry!.faceDepthM[n+1],
 maxFluxDifferenceWM2:Math.max(...correct.map((q,i)=>Math.abs(q-display.heatFacesWM2[i]))),
},null,2));
