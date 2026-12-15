import {pinFuelExperiment} from './fuel-experiments.js';
import {sampleFuelTransport,type FuelTransportResult} from './fuel-transport.js';
import {FUEL_PAIRS,type FuelConfig,type simulateFuelCentrifuge} from './fuel-centrifuge.js';
import type {ProducingCodeIdentity} from '../../../platform/provenance/producing-code.js';
import type {requestSimulationWithIdentity} from '../worker/worker-client.js';

export type AcceptedFuelSnapshot = {
 result: ReturnType<typeof simulateFuelCentrifuge> & {transport?: FuelTransportResult};
 producingCode?: ProducingCodeIdentity | null;
 camera?: NonNullable<Parameters<typeof pinFuelExperiment>[1]>['camera'];
 timeS?: number;mode?: string;
};
export type PinnedFuelSnapshot = ReturnType<typeof pinFuelExperiment>;
export type FuelComparisonOptions = {document?: Document;host: HTMLElement;request: typeof requestSimulationWithIdentity;
 onApply?: (config: FuelConfig)=>void;onPin?: (snapshot: PinnedFuelSnapshot)=>void;onClear?: ()=>void};

const inputLabels={
 pair:['Feed',''],application:['Application',''],radiusM:['Vessel radius','m'],lengthM:['Vessel length','m'],
 magneticT:['Axial magnetic field','T'],currentA:['Initial discharge current','A'],gasK:['Initial / bath gas temperature','K'],
 pressurePa:['Initial gas pressure','Pa'],ionFraction:['Ionized number fraction',''],collisionHz:['Ion → neutral collision rate','s⁻¹'],
 dragHz:['Neutral wall drag rate','s⁻¹'],conductivitySm:['Effective perpendicular conductivity','S/m'],
 driveInnerFraction:['Drive annulus inner radius / a',''],durationS:['Run duration','s'],cutFraction:['Collection radius / a',''],
 stages:['Stages',''],feedStage:['Feed stage',''],pumpSpeedM3S:['Pump speed','m³/s'],conductanceM3S:['Inlet conductance','m³/s'],
 lightFraction:['Feed light fraction',''],linerK:['Initial liner temperature','K'],linerConductanceWK:['Liner conductance','W/K'],
 lithiumSeed:['Lithium-seeded CIV reference',''],radialDiffusivityM2S:['Radial diffusivity','m²/s'],
 fusionMW:['Fusion power reference','MW'],burnFraction:['Burn fraction',''],loopTimeS:['Fuel processing delay','s'],
} satisfies Record<keyof FuelConfig,[string,string]>;

/** Accepted-state tools only; this module never reads in-flight slider values. */
export function createFuelComparisonTools({document:doc=document,host,onPin=()=>{},onClear=()=>{}}: FuelComparisonOptions){
 const el=<K extends keyof HTMLElementTagNameMap>(tag: K,text?: string)=>{const n=doc.createElement(tag);if(text!==undefined)n.textContent=text;return n;};
 const root=el('section');root.className='fuel-comparison-tools';host.append(root);
 const bar=el('div'),pinButton=el('button','Pin A'),clearButton=el('button','Clear comparison'),summary=el('output');
 bar.className='fuel-comparison-bar';pinButton.type=clearButton.type='button';pinButton.disabled=true;clearButton.disabled=true;
 pinButton.setAttribute('aria-label','Pin accepted experiment as comparison A');summary.setAttribute('aria-live','polite');
 bar.append(pinButton,clearButton,summary);root.append(bar);
 const delta=el('output');delta.className='fuel-comparison-delta';delta.hidden=true;root.append(delta);
 const inputs=el('output');inputs.className='fuel-comparison-inputs fuel-comparison-delta';inputs.hidden=true;
 inputs.setAttribute('aria-label','Accepted inputs: A to B');root.append(inputs);
 let latest: AcceptedFuelSnapshot | null=null,pinned: PinnedFuelSnapshot | null=null,disposed=false;
 const fmt=(v: number | null)=>v===null?'Undefined':Number(v).toLocaleString(undefined,{maximumSignificantDigits:3});
 function showInputs(){
  inputs.hidden=!pinned||!latest;if(!pinned||!latest){inputs.textContent='';return;}
  const a=pinned.result,b=latest.result,changes:string[]=[];
  const value=(key:keyof FuelConfig,c:FuelConfig)=>key==='pair'?FUEL_PAIRS[c.pair].label:
   typeof c[key]==='boolean'?(c[key]?'on':'off'):`${c[key]}${inputLabels[key][1]?` ${inputLabels[key][1]}`:''}`;
  for(const key of Object.keys(inputLabels) as (keyof FuelConfig)[])
   if(a.config[key]!==b.config[key])changes.push(`${inputLabels[key][0]}: ${value(key,a.config)} → ${value(key,b.config)}`);
  const oa=a.transport?.operation,ob=b.transport?.operation;
  if(oa&&ob){
   if(oa.events.length!==ob.events.length||oa.events.some((event,i)=>event.timeS!==ob.events[i].timeS||event.currentA!==ob.events[i].currentA))
    changes.push('The current-switch history changed');
   const ta=oa.thermal,tb=ob.thermal;
   for(const [key,label,unit]of [
    ['enabled','Temperature evolution',''],['wallCapacityJK','Liner heat capacity','J/K'],
    ['gasWallWK','Gas–wall conductance','W/K'],['coolingWK','Cooling conductance','W/K'],['coolantK','Coolant temperature','K'],
   ] as const)if(ta[key]!==tb[key]){
    const describe=(v:boolean|number)=>typeof v==='boolean'?(v?'on':'off'):`${v}${unit?` ${unit}`:''}`;
    changes.push(`${label}: ${describe(ta[key])} → ${describe(tb[key])}`);
   }
   const spatial=(t:typeof ta)=>t.spatial?`${t.spatial.material}, ${t.spatial.thicknessM} m, ${t.spatial.cells} cells`:'lumped';
   if(spatial(ta)!==spatial(tb))changes.push(`Liner model: ${spatial(ta)} → ${spatial(tb)}`);
   const gas=(t:typeof ta)=>t.gas?`spatial, ${t.gas.conductivityWMK} W/(m K)`:'lumped';
   if(gas(ta)!==gas(tb))changes.push(`Gas model: ${gas(ta)} → ${gas(tb)}`);
   const accuracy=(t:typeof ta)=>t.gas?.accuracy;
   if(accuracy(ta)?.relativeTolerance!==accuracy(tb)?.relativeTolerance||accuracy(ta)?.temperatureToleranceK!==accuracy(tb)?.temperatureToleranceK)
    changes.push('Gas timestep accuracy changed');
  }
  inputs.textContent=changes.length?`Changed A → B: ${changes.join('; ')}.`:'Same accepted base inputs.';
  if(!oa||!ob)inputs.textContent+=' Drive and thermal histories are not available for this comparison.';
 }
 function showDifference(){
  showInputs();
  delta.hidden=!pinned||!latest;if(!pinned||!latest){delta.textContent='';return;}
  const a=pinned.result,b=latest.result,mode=latest.mode??'equilibrium';
  const transient=['spin','transport'].includes(mode),timeS=Math.min(latest.timeS??0,a.config.durationS,b.config.durationS);
  if(transient&&(!a.transport||!b.transport)){delta.textContent='The time-dependent comparison is not available';return;}
  const sa=transient?sampleFuelTransport(a.transport!,timeS):null,sb=transient?sampleFuelTransport(b.transport!,timeS):null;
  const speedA=sa?sa.neutralRadS*a.config.radiusM:a.samples.at(-1)!.neutralMS;
  const speedB=sb?sb.neutralRadS*b.config.radiusM:b.samples.at(-1)!.neutralMS;
  const purityA=sa?sa.collection.innerLightPurity:a.collection.innerLightPurity,purityB=sb?sb.collection.innerLightPurity:b.collection.innerLightPurity;
  const sameCut=a.config.pair===b.config.pair&&a.config.cutFraction===b.config.cutFraction;
  const signed=(value: number)=>`${value>0?'+':''}${fmt(value)}`;
  const purity=sameCut&&purityA!==null&&purityB!==null?`Δ inner light ${signed(100*(purityB-purityA))} pp`:'Inventory cuts/species differ';
  delta.textContent=`${purity} · Δ gas ${signed(speedB-speedA)} m/s · ${transient?`${fmt(timeS)} s`:'final reference'}`;
  delta.title=`B minus A. ${transient?'Same physical time. Closed-wall inventory, not extracted product.':'Final equilibrium inventory with fixed uniform inertia.'}`;
 }
 const ready=()=>{pinButton.disabled=!latest;};
 pinButton.addEventListener('click',()=>{
  if(!latest)return;
  pinned=pinFuelExperiment(latest,{camera:latest.camera,timeS:latest.timeS??0,mode:latest.mode??'equilibrium'});
  const c=pinned.config;
  summary.textContent=`A · ${fmt(c.magneticT)} T · ${fmt(c.currentA)} A · ${fmt(c.gasK)} K`;
  summary.title='Accepted configuration';
  clearButton.disabled=false;showDifference();onPin(pinned);
 });
 clearButton.addEventListener('click',()=>{pinned=null;summary.textContent='';clearButton.disabled=true;showDifference();onClear();});
 return {accept(snapshot: AcceptedFuelSnapshot | null){
  if(disposed)return;
  latest=snapshot;ready();showDifference();
 },get pinned(){return pinned;},dispose(){disposed=true;root.remove();}};
}
