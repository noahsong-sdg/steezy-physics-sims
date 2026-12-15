import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {DEFAULT_FUEL_CENTRIFUGE,simulateFuelCentrifuge} from '../../src/studies/marathon/centrifuge/fuel-centrifuge.js';
import {simulateFuelTransport,sampleFuelTransport} from '../../src/studies/marathon/centrifuge/fuel-transport.js';
import {fuelHistoryCurve} from '../../src/studies/marathon/centrifuge/fuel-history.js';
import {renderPlots} from '../../src/studies/marathon/view/laboratory.js';
import {setupFuelCentrifuge} from '../../src/studies/marathon/centrifuge/fuel-centrifuge-ui.js';
import {createFuelViewTools} from '../../src/studies/marathon/centrifuge/fuel-view-ui.js';
import * as geometry from '../../src/studies/marathon/centrifuge/fuel-centrifuge-geometry.js';

function release(scene:THREE.Object3D){
 const resources=new Set<any>();
 scene.traverse((node:any)=>{if(node.geometry)resources.add(node.geometry);for(const material of node.material?Array.isArray(node.material)?node.material:[node.material]:[]){resources.add(material);for(const value of Object.values(material) as any[])if(value?.isTexture)resources.add(value);}});
 for(const resource of resources)resource.dispose();
}
function result(){
 const reference=simulateFuelCentrifuge({...DEFAULT_FUEL_CENTRIFUGE,currentA:.06,lightFraction:.5});
 return {...reference,transport:simulateFuelTransport(reference,{cells:48,steps:256})};
}

export function history(){
 const rotor=simulateFuelCentrifuge({...DEFAULT_FUEL_CENTRIFUGE,currentA:.06,lightFraction:.5});
 const model=simulateFuelTransport(rotor,{cells:16,steps:32});model.checkpoints=[model.snapshots[0],model.snapshots.at(-1)!];
 const [a,b]=model.checkpoints,time=b.timeS*.37,sample=sampleFuelTransport(model,time);
 const li=a.ionAngularMomentumKgM2S*.63+b.ionAngularMomentumKgM2S*.37,ln=a.neutralAngularMomentumKgM2S*.63+b.neutralAngularMomentumKgM2S*.37;
 const expected=.5*(li*li/model.mechanics.ii+ln*ln/sample.neutralInertiaKgM2);
 const curve=fuelHistoryCurve(model,model.checkpoints,'Kinetic energy','Energy (J)',snapshot=>snapshot.energy.kineticJ);
 const host=document.createElement('div');document.body.append(host);
 const controller=renderPlots(host,[curve],{revealUntil:time});
 const points=()=>[...host.querySelector('path[stroke-width="2"]')!.getAttribute('d')!.matchAll(/[ML]([\d.e+-]+) ([\d.e+-]+)/g)].map(match=>[Number(match[1]),Number(match[2])]);
 const endpoint=points().at(-1)!,readout=host.querySelector('.plot-readout')!.textContent;
 controller.setCursor(0);const startPoints=points();controller.setCursor(time);const restoredEndpoint=points().at(-1)!;
 host.remove();return {endpoint,expectedY:250-205*expected/b.energy.kineticJ,readout,formattedExpected:expected.toLocaleString(undefined,{maximumSignificantDigits:4}),startPoints,restoredEndpoint,y:curve.y,expectedYHistory:[a.energy.kineticJ,b.energy.kineticJ]};
}

let accepted:ReturnType<typeof result>,ui:ReturnType<typeof setupFuelCentrifuge>|undefined,builds:any[]=[],requests:any[]=[];
export async function startAcceptedUI(){
 accepted=result();builds=[];requests=[];
 const graphics=[{createApparatusViewer:(_frame:any,options:any)=>({
  async load(asset:any){const built=await options.loader.loadAsync(asset.model);builds.push(built);},
  setAnimation(){},refresh(){},resize(){},select(){},reset(){},cameraPose:()=>({position:[1,1,1],target:[0,0,0]}),setCamera(){},dispose(){},
 })},geometry];
 ui=setupFuelCentrifuge({document,request:async(record:any)=>{requests.push(record);return {result:accepted as any,producingCode:null};},loadGraphics:async()=>graphics as any});
 ui.setActive(true);for(let i=0;i<30;i++)await Promise.resolve();
 return {accepted:!!ui.latest,requestCount:requests.length,includeTransport:requests[0]?.includeTransport};
}
export function plotObservation(){
 const select=document.getElementById('fuel-plot') as HTMLSelectElement;
 return {options:[...select.options].map(option=>option.value),hasSvg:!!ui!.nodes.plots.querySelector('svg'),paths:[...ui!.nodes.plots.querySelectorAll('path')].map(path=>path.getAttribute('d')??''),text:ui!.nodes.plots.textContent};
}
export function probeObservation(){
 const probe=builds.at(-1).tools.sampleAt(accepted.config.radiusM*.5),sample=sampleFuelTransport(accepted.transport,.137);
 return {requestCount:requests.length,speedMS:probe.speedMS,expectedSpeedMS:sample.neutralRadS*accepted.config.radiusM*.5,timeS:probe.timeS};
}
export function disposeAcceptedUI(){ui?.dispose();builds.forEach(built=>release(built.scene));document.body.replaceChildren();}

let cutaway:any;
export async function startCutaway(){
 const response=await fetch('/models/centrifuge-assembly.glb');if(!response.ok)throw new Error('Assembly fixture unavailable.');
 const template=await new GLTFLoader().parseAsync(await response.arrayBuffer(),'');
 const accepted=simulateFuelCentrifuge(DEFAULT_FUEL_CENTRIFUGE),before=JSON.stringify(accepted);
 const built=geometry.buildFuelCentrifugeGeometry({config:accepted.config,result:accepted,assembly:template.scene,diagnostics:true});
 const host=document.createElement('main');document.body.append(host);let changes=0;
 const view=createFuelViewTools({document,host,onChange:()=>{changes++;view.apply(built.tools);}});view.apply(built.tools);
 cutaway={accepted,before,built,template,host,view,changes:()=>changes};
 const wall=built.scene.getObjectByName('Vessel_pressure_wall')??built.scene.getObjectByName('Vessel pressure wall');
 return {state:{...view.state},groupVisible:built.tools!.group.visible,clippingPlanes:((wall as THREE.Mesh).material as THREE.Material).clippingPlanes!.length};
}
export function cutawayObservation(){
 return {changes:cutaway.changes(),fieldVisible:cutaway.built.tools.drive.group.getObjectByName('B').visible,acceptedUnchanged:JSON.stringify(cutaway.accepted)===cutaway.before};
}
export function disposeCutaway(){
 let disposed=0;cutaway.built.tools.drive.group.traverse((node:any)=>node.geometry?.addEventListener('dispose',()=>disposed++));
 cutaway.built.tools.dispose();const first=disposed;cutaway.built.tools.dispose();const second=disposed;
 release(cutaway.built.scene);release(cutaway.template.scene);cutaway.host.remove();cutaway=null;
 return {first,second};
}
