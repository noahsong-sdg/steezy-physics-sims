import * as THREE from 'three';
import {DEFAULT_FUSION_BEAM,simulateFusionBeam} from '../../src/studies/marathon/beam/fusion-reactor.js';
import {sourceMotionState} from '../../src/studies/marathon/view/reactor-motion.js';
import {createReactorMotionLayer} from '../../src/studies/marathon/view/reactor-motion-layer.js';

/** Actual animation buffers mounted in the native browser, with known SI hardware. */
export function fixture(span=10,filmThickness=1e-6){
 const frame=document.createElement('div');document.body.append(frame);
 const root=new THREE.Group();root.name='SI engineering assembly';
 for(const [id,x,depth] of [['target',filmThickness/2,filmThickness],['accelerator',-span-.01,.02]] as const){
  const mesh=new THREE.Mesh(new THREE.BoxGeometry(depth,.12,.12),new THREE.MeshBasicMaterial());
  mesh.userData.componentId=id;mesh.position.x=x;root.add(mesh);
 }
 let changes=0;const layer=createReactorMotionLayer(frame,()=>{changes++;}),state=sourceMotionState(simulateFusionBeam(DEFAULT_FUSION_BEAM))!;
 layer.update(state,root);
 const object=(index:number)=>layer.group.children[index] as THREE.Points;
 const point=(index:number,sample=0)=>new THREE.Vector3().fromBufferAttribute(object(index).geometry.getAttribute('position'),sample);
 const count=(index:number)=>object(index).geometry.drawRange.count;
 const coordinates=(index:number)=>Array.from(object(index).geometry.getAttribute('position').array);
 return {layer,state,root,frame,point,count,coordinates,get changes(){return changes;},dispose(){layer.dispose();root.traverse(node=>{if(node instanceof THREE.Mesh){node.geometry.dispose();for(const material of Array.isArray(node.material)?node.material:[node.material])material.dispose();}});frame.remove();}};
}
export function neutronPairs(f:ReturnType<typeof fixture>){
 return Array.from({length:f.count(1)/2},(_,i)=>{
  const index=2*i,a=f.point(1,index),b=f.point(1,index+1);
  const direction=f.point(2,2*index+1).sub(f.point(2,2*index)).normalize();
  const opposite=f.point(2,2*(index+1)+1).sub(f.point(2,2*(index+1))).normalize();
  const birth=a.clone().add(b).multiplyScalar(.5);
  return {birth,direction,opposite,leftDistance:a.distanceTo(birth),rightDistance:b.distanceTo(birth)};
 });
}
export {DEFAULT_FUSION_BEAM};

export function lifecycle(){
 const f=fixture(.29),panel=f.frame.querySelector<HTMLDetailsElement>('.reactor-processes')!;
 const original=f.coordinates(0);f.layer.tick(.05);
 const moving={before:original,after:f.coordinates(0),counts:[0,1,4].map(index=>f.count(index)),depths:Array.from({length:f.count(0)},(_,i)=>f.point(0,i).x)};
 f.layer.update({...f.state,neutronRateS:0,neutronEnergyMeV:null},f.root);
 const noFusion={beam:f.count(0),neutrons:f.count(1),reactions:f.count(4),heat:!!panel.querySelector('.reactor-heat path')};
 f.layer.update({...f.state,particleRateS:0,neutronRateS:0,depositedPowerW:0},f.root);
 const noPower=[f.count(0),f.count(3)];
 f.layer.update(f.state,f.root,true);const pending={visible:f.layer.group.visible,running:f.layer.running};
 f.layer.update(null,f.root);const invalid={hidden:panel.hidden,visible:f.layer.group.visible};
 f.layer.update(f.state,f.root);panel.open=true;panel.querySelector<HTMLButtonElement>('button')!.click();
 const pausedBefore=f.coordinates(0);f.layer.tick(.05);const paused={before:pausedBefore,after:f.coordinates(0),running:f.layer.running,changes:f.changes};
 panel.querySelector<HTMLButtonElement>('button')!.click();
 const radius=()=>Math.max(...Array.from({length:f.count(0)},(_,i)=>{const p=f.point(0,i);return Math.hypot(p.y,p.z);}));
 const oldRadius=radius();f.layer.update({...f.state,areaM2:f.state.areaM2*4},f.root);const doubledRadius=radius()/oldRadius;
 f.layer.update({...f.state,heatFacesWM2:Array.from({length:1025},()=>-1000),heatGeometry:{faceDepthM:Array.from({length:1025},(_,i)=>i*2e-6/1024),filmThicknessM:1e-6,backingThicknessM:1e-6}},f.root);
 const heat=f.layer.group.children[3] as THREE.LineSegments;
 const refined={count:heat.geometry.drawRange.count,capacity:heat.geometry.getAttribute('position').count,direction:panel.dataset.heatDirection};
 f.layer.update({kind:'power-reference'},f.root);const reference={basis:panel.dataset.basis,beam:f.count(0),beamOptionHidden:panel.querySelector<HTMLInputElement>('[aria-label="Show beam"]')!.parentElement!.hidden};
 f.layer.update(f.state,f.root);for(const input of panel.querySelectorAll<HTMLInputElement>('input')){input.checked=false;input.dispatchEvent(new Event('change'));}
 const disabled=f.layer.running,beam=panel.querySelector<HTMLInputElement>('[aria-label="Show beam"]')!;
 beam.checked=true;beam.dispatchEvent(new Event('change'));const resumed=f.layer.running;
 f.layer.update({...f.state,particleRateS:0,neutronRateS:0,depositedPowerW:0},f.root);const empty=f.layer.running;
 f.root.name='Blender illustrative envelope';const extent=(areaM2:number)=>{f.layer.update({...f.state,areaM2},f.root);return radius();};
 const small=extent(.025),large=extent(.1);f.root.name='SI engineering assembly';f.layer.update(f.state,f.root);
 const beforeShift=f.coordinates(0);f.root.children[0]!.position.y=-.03;
 const microscope=f.root.children[0]!.clone();microscope.position.set(1,2,0);microscope.userData.expandedDepth=true;f.root.add(microscope);f.layer.update(f.state,f.root);
 const shifted=f.coordinates(0);f.dispose();
 return {moving,noFusion,noPower,pending,invalid,paused,doubledRadius,refined,reference,disabled,resumed,empty,small,large,beforeShift,shifted};
}
export function reducedMotion(){
 const f=fixture(.29),before=f.coordinates(0);f.layer.tick(.05);
 const observed={before,after:f.coordinates(0),running:f.layer.running,count:f.count(0)};f.dispose();return observed;
}
