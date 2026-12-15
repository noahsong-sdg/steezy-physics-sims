import {setupFusionLaboratory,type FusionBeamResult} from '../../src/studies/marathon/beam/fusion-ui.js';
let result:FusionBeamResult|null=null;
let lab:ReturnType<typeof setupFusionLaboratory>;
export function mount(){
 document.body.innerHTML='<main><div id="fusion-controls"></div><div id="fusion-assumption-controls"></div><label><input id="fusion-beam-enabled" type="checkbox">Beam enabled</label><label><input id="fusion-target-enabled" type="checkbox">Target enabled</label><p id="fusion-status" role="status" aria-label="Source calculation"></p><button id="export-fusion">Export source</button><section aria-label="Exposure"></section></main>';
 lab=setupFusionLaboratory({exposureHost:document.querySelector('section')!,onUpdate:value=>{result=value;}});
}
export function state(){return {config:lab.read(),result};}

export async function constantPlot(value:number|null){
 const {renderPlots}=await import('../../src/studies/marathon/view/laboratory.js');
 const {gaussianCentrifuge}=await import('../../src/studies/marathon/reference/gaussian-centrifuge.js');
 const {equilibriumPresentation}=await import('../../src/studies/marathon/reference/focused-diagnostics.js');
 const host=document.createElement('section');document.body.append(host);
 let curve={label:'Pθ',x:[0,1,2],y:[value!,value!,value!],xLabel:'Time (ms)',yLabel:'Mean Pθ (kg m²/s)'};
 if(value===null){const result=gaussianCentrifuge({radius:.2,rotationRadS:0,ionTemperatureEV:5,electronTemperatureEV:5,magneticT:.06,densityWidthM:.1,axisDensityM3:1e18,bins:10,species:[{massU:40,chargeState:1,axisFraction:.5},{massU:84,chargeState:1,axisFraction:.5}]});curve=equilibriumPresentation(result,.7).curves.find(c=>c.yLabel==='Omitted electron-inertia force ratio')! as typeof curve;}
 renderPlots(host,[curve]);return {values:curve.y,ticks:[...host.querySelectorAll('svg text[x="65"]')].map(e=>Number(e.textContent))};
}
