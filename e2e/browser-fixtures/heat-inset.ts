import {createReactorHeatInset} from '../../src/studies/marathon/view/reactor-heat-inset.js';
import type {BeamMotionState} from '../../src/studies/marathon/view/reactor-motion.js';

function selected(overrides:Partial<BeamMotionState>={}):BeamMotionState{
 return {kind:'beam',basis:'selected target state',timeS:1,energyKeV:100,areaM2:.02,
  particleRateS:0,neutronRateS:0,neutronEnergyMeV:null,depositedPowerW:0,reactionDepthCDF:null,
  temperatureK:[700,600,450,400],heatFacesWM2:[0,100,1000,10000,100000],
  heatGeometry:{faceDepthM:[0,.5e-6,2e-6,.001002,.004002],filmThicknessM:2e-6,backingThicknessM:.004},...overrides};
}
function fixture(){
 const host=document.createElement('div');document.body.append(host);
 const inset=createReactorHeatInset(host);
 const bars=()=>[...inset.element.querySelectorAll<SVGLineElement>('line')].filter(line=>line.querySelector('title'));
 const paths=()=>[...inset.element.querySelectorAll<SVGPathElement>('path')];
 const strips=()=>[...inset.element.querySelectorAll<SVGRectElement>('rect')];
 return {inset,bars,paths,strips,close:()=>host.remove()};
}
const numbers=(path:SVGPathElement)=>(path.getAttribute('d')!.match(/[-+]?(?:\d*\.)?\d+(?:e[-+]?\d+)?/gi)??[]).map(Number);
const extent=(path:SVGPathElement)=>{const p=numbers(path),x=[p[0],p[2],p[4]],y=[p[1],p[3],p[5]];return [Math.max(...x)-Math.min(...x),Math.max(...y)-Math.min(...y)];};

export function physicalDepths(){
 const f=fixture();f.inset.update(selected());
 const fractions=f.strips().map(strip=>{
  const x=Number(strip.getAttribute('x')),width=Number(strip.getAttribute('width'));
  return f.bars().filter(bar=>Number(bar.getAttribute('x1'))>=x&&Number(bar.getAttribute('x1'))<=x+width).map(bar=>(Number(bar.getAttribute('x1'))-x)/width);
 });
 const observed={fractions,physicalFaces:f.bars().length};f.close();return observed;
}

export function localFlux(){
 const f=fixture(),state=selected();f.inset.update(state);
 const before=f.bars().map(bar=>Number(bar.getAttribute('opacity')));
 state.heatFacesWM2[state.heatFacesWM2.length-1]=1e9;f.inset.update(state);
 const after=f.bars().map(bar=>Number(bar.getAttribute('opacity')));f.close();return {before,after};
}

export function refinement(){
 const f=fixture();f.inset.update(selected());const coarse=extent(f.paths()[0]);
 const n=64,film=2e-6,back=.004;
 f.inset.update(selected({heatGeometry:{filmThicknessM:film,backingThicknessM:back,
  faceDepthM:[...Array.from({length:n+1},(_,i)=>film*i/n),...Array.from({length:n},(_,i)=>film+back*(i+1)/n)]},
  heatFacesWM2:Array.from({length:2*n+1},(_,i)=>i===0?0:1000)}));
 const strips=f.strips().map(strip=>{
  const x=Number(strip.getAttribute('x')),width=Number(strip.getAttribute('width'));
  const bars=f.bars().filter(bar=>Number(bar.getAttribute('x1'))>=x&&Number(bar.getAttribute('x1'))<=x+width);
  return {faces:bars.length,clearances:bars.slice(1).map((bar,i)=>Number(bar.getAttribute('x1'))-Number(bars[i].getAttribute('x1'))-(Number(bar.getAttribute('stroke-width'))+Number(bars[i].getAttribute('stroke-width')))/2)};
 });
 const before=f.paths()[0].getAttribute('d'),initialExtents=f.paths().map(extent);f.inset.tick(.5);
 const moved=before!==f.paths()[0].getAttribute('d'),animatedExtents=f.paths().map(extent);
 const phases=[0,.5,.999].map(phase=>{
  f.inset.tick(phase);
  return f.strips().map(strip=>{
   const x=Number(strip.getAttribute('x')),width=Number(strip.getAttribute('width'));
   const tips=f.paths().map(path=>numbers(path)[2]).filter(value=>value>=x-3&&value<=x+width+3).sort((a,b)=>a-b);
   return {count:tips.length,gaps:tips.slice(1).map((tip,i)=>tip-tips[i])};
  });
 });
 const observed={coarse,strips,pathCount:f.paths().length,initialExtents,moved,animatedExtents,phases};f.close();return observed;
}

export function signedBoundary(){
 const f=fixture(),state=selected({heatFacesWM2:[0,10000,0,0,0]});
 const internal={...f.inset.update(state),running:f.inset.running};
 const out=f.inset.update({...state,heatFacesWM2:[0,0,0,0,500]}),outPath=numbers(f.paths().at(-1)!);
 const inward=f.inset.update({...state,heatFacesWM2:[0,0,0,0,-500]}),inPath=numbers(f.paths().at(-1)!);
 const zero={...f.inset.update({...state,heatFacesWM2:[0,0,0,0,0]}),paths:f.paths().length,running:f.inset.running};
 const observed={internal,out,outwardDelta:outPath[2]-outPath[0],inward,inwardDelta:inPath[2]-inPath[0],zero};f.close();return observed;
}

export function sparseFlux(){
 const f=fixture(),film=2e-6,back=.004,n=16;
 const faceDepthM=[0,film/2,film,...Array.from({length:n},(_,i)=>film+back*(i+1)/n)];
 const state=selected({heatGeometry:{faceDepthM,filmThicknessM:film,backingThicknessM:back},heatFacesWM2:faceDepthM.map(()=>0)});
 state.heatFacesWM2[state.heatFacesWM2.length-1]=5000;
 const boundary={...f.inset.update(state),paths:f.paths().length,titles:f.bars().map(bar=>bar.querySelector('title')!.textContent),visiblePositive:f.bars().some(bar=>Number(bar.getAttribute('opacity'))>0)};
 state.heatFacesWM2.fill(0);state.heatFacesWM2[6]=-5000;
 const internal={...f.inset.update(state),paths:f.paths().length,titles:f.bars().map(bar=>bar.querySelector('title')!.textContent),visibleNegative:f.bars().some(bar=>Number(bar.getAttribute('opacity'))>0)};
 const observed={boundary,internal};f.close();return observed;
}

export function unresolvedModes(){
 const f=fixture(),source=selected({basis:'initial source',timeS:null,heatGeometry:null,heatFacesWM2:[],temperatureK:[],depositedPowerW:1000});
 const initial={...f.inset.update(source),paths:f.paths().length};
 const zero={...f.inset.update({...source,depositedPowerW:0}),paths:f.paths().length,running:f.inset.running};
 const reference={...f.inset.update({kind:'power-reference'}),running:f.inset.running};
 f.inset.element.hidden=true;const hiddenRunning=f.inset.running;
 const observed={initial,zero,reference,hiddenRunning};f.close();return observed;
}
