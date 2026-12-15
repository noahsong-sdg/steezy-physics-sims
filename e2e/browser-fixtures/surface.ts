import * as THREE from 'three';
import {surfaceState} from '../../src/studies/marathon/view/surface-state.js';
import {createSurfaceLayer,surfaceColour} from '../../src/studies/marathon/view/surface-layer.js';
import {createApparatusViewer} from '../../src/studies/marathon/view/apparatus-viewer.js';
import {DEFAULT_CONFIG,simulate} from '../../src/studies/marathon/reference/physics.js';
import {DEFAULT_GEOMETRY,geometry} from '../../src/studies/marathon/reference/geometries.js';
import {DEFAULT_COUPLED_TARGET,simulateCoupledTarget} from '../../src/studies/marathon/beam/coupled-target.js';
import {DEFAULT_FUSION_BEAM} from '../../src/studies/marathon/beam/fusion-reactor.js';
import {simulateDoublewell,DEFAULT_DOUBLEWELL} from '../../src/studies/marathon/reference/doublewell-dynamics.js';

const config={...DEFAULT_CONFIG,length:.02,particlesPerSpecies:4,dt:2e-8,duration:1e-5};
const packet=()=>surfaceState({model:'rotating',settings:config,result:simulate(config),acceptedModel:'rotating',acceptedSettings:config});
function setup(){const frame=document.createElement('main');document.body.append(frame);return {frame,layer:createSurfaceLayer(frame)};}
function change(frame:HTMLElement,label:string,value:string){const control=frame.querySelector(`select[aria-label="${label}"]`) as HTMLSelectElement;control.value=value;control.dispatchEvent(new Event('change'));return control;}

export function orbitProjection(){
 const {frame,layer}=setup(),state=packet();
 if(state.status!=='ready')throw new Error('Expected accepted orbit fixture.');
 layer.update(state,config);
 const overlay=layer.group.getObjectByName('Accepted numerical surfaces')!,mesh=overlay.children[0] as THREE.Mesh;
 const field=state.snapshot.fields[0]!,samples=mesh.geometry.getAttribute('sampleIndex'),positions=mesh.geometry.getAttribute('position'),colours=mesh.geometry.getAttribute('color');
 const sample=20,vertex=Array.from(samples.array).findIndex(value=>value===sample);
 layer.pick({object:mesh,distance:0,point:new THREE.Vector3().fromBufferAttribute(positions,vertex),face:{a:vertex,b:vertex,c:vertex,normal:new THREE.Vector3(),materialIndex:0}});
 const observed={hardware:!!layer.group.getObjectByName('engineering-rotating'),draws:overlay.children.length,vertex,
  colors:Array.from({length:3},(_,axis)=>colours.array[vertex*3+axis]),expectedColors:surfaceColour(field.values[sample]!,field.domain).toArray(),z:positions.getZ(vertex),expectedZ:config.length/2,
  readout:frame.textContent,sample:frame.querySelector<HTMLSelectElement>('select[aria-label="Inspect an exact surface sample"]')!.value,expectedReadout:`${Number(field.values[sample]!.toPrecision(5))} V/m`};
 layer.dispose();return {...observed,remainingChildren:frame.children.length};
}

export function targetProjection(){
 const {frame,layer}=setup();
 const source={...DEFAULT_FUSION_BEAM,beamCurrentA:0,stoppingModel:'geant4-bragg' as const,materialColumnM2:1e22,exposureS:.001};
 const config={...DEFAULT_COUPLED_TARGET,depthCells:4,backingCells:2,samples:10,cooldownS:0,maxStepS:.001};
 const result=simulateCoupledTarget(source,config),state=surfaceState({model:'beam-target',settings:config,result,acceptedModel:'beam-target',acceptedSettings:config,selectedState:result.final,source,acceptedSource:source});
 layer.update(state);change(frame,'Surface quantity','temperature-backing');
 const hardware=layer.group.getObjectByName('engineering-beam-target')!,microscope=layer.group.getObjectByName('Depth microscope: backing')!;
 layer.group.updateWorldMatrix(true,true);
 const physical=layer.group.getObjectByName('Accepted numerical surfaces')!.children[0] as THREE.Mesh;physical.geometry.computeBoundingBox();
 const backing={readout:frame.textContent,microscopeMinY:new THREE.Box3().setFromObject(microscope).min.y,hardwareMaxY:new THREE.Box3().setFromObject(hardware).max.y,
  minDepth:physical.geometry.boundingBox!.min.z,maxDepth:physical.geometry.boundingBox!.max.z,filmThickness:config.filmThicknessM,totalThickness:config.filmThicknessM+config.backingThicknessM};
 change(frame,'Surface quantity','tritiumFraction');
 const film={present:!!layer.group.getObjectByName('Depth microscope: film'),backingAbsent:!layer.group.getObjectByName('Depth microscope: backing')};
 change(frame,'Inspect an exact surface sample','2');const fractionReadout=frame.textContent;
 layer.update({status:'pending',reason:'Changed source'});
 const pending={hardware:!!layer.group.getObjectByName('engineering-beam-target'),surfaceAbsent:!layer.group.getObjectByName('Accepted numerical surfaces'),microscopeAbsent:!layer.group.getObjectByName('Depth microscope: film'),selectsHidden:[...frame.querySelectorAll('select')].every(select=>select.hidden),readout:frame.textContent};
 layer.dispose();return {status:state.status,backing,film,fractionReadout,pending};
}

export async function acceptedViewerLifecycle(){
 const {frame,layer}=setup();frame.style.cssText='width:800px;height:600px';
 let scene:THREE.Scene|undefined,camera:THREE.PerspectiveCamera|undefined,viewControls:any,complete!:(value:{scene:THREE.Object3D})=>void;
 const reference=new THREE.Group();reference.add(new THREE.Mesh(new THREE.BoxGeometry(1,1,1),new THREE.MeshStandardMaterial()));
 const viewer=createApparatusViewer(frame,{loader:{loadAsync:()=>new Promise(resolve=>{complete=resolve;})},displayFactory:()=>({renderer:{render(value:any){scene=value;},clear(){},setSize(){}},dispose(){}}),controlsFactory:(value:any)=>{camera=value;return viewControls={target:new THREE.Vector3(),minDistance:0,maxDistance:Infinity,addEventListener(){},removeEventListener(){},update(){camera!.lookAt(this.target);},dispose(){}};}});
 try{
  const loading=viewer.load({model:'test.glb'});viewer.updateSurfaceState(packet(),config);complete({scene:reference});await loading;
  const expectedCenter=new THREE.Box3().setFromObject(scene!.getObjectByName('SI engineering assembly')!).getCenter(new THREE.Vector3());
  const loaded={referenceHidden:!reference.visible,centerError:viewControls.target.distanceTo(expectedCenter)};
  const beforeFocus=camera!.position.length();viewer.focus('source');const afterFocus=camera!.position.length();
  camera!.position.add(new THREE.Vector3(.03,.01,0));const before=camera!.position.clone();viewer.updateSurfaceState(packet(),config);
  const refreshError=camera!.position.distanceTo(before);
  viewer.setPending(true);const pending={referenceHidden:!reference.visible,hardware:!!scene!.getObjectByName('engineering-rotating'),surfaceAbsent:!scene!.getObjectByName('Accepted numerical surfaces')};
  viewer.updateSurfaceState(packet(),config);const acceptedReferenceHidden=!reference.visible;
  viewer.updateSurfaceState(null);const cleared={referenceVisible:reference.visible,hardwareAbsent:!scene!.getObjectByName('engineering-rotating')};
  viewer.dispose();layer.dispose();return {loaded,beforeFocus,afterFocus,refreshError,pending,acceptedReferenceHidden,cleared,remainingChildren:frame.children.length};
 }finally{viewer.dispose();layer.dispose();}
}

export function unsupportedRecovery(){
 const {frame,layer}=setup(),curved={...DEFAULT_GEOMETRY,length:10,curvatureRadius:.2};
 const invalid=surfaceState({model:'curved',settings:curved,result:geometry('curved',curved),acceptedModel:'curved',acceptedSettings:curved});
 layer.update(invalid,curved);const rejected={children:layer.group.children.length,readout:frame.textContent};
 layer.update(packet(),config);const rebuilt=!!layer.group.getObjectByName('engineering-rotating');
 layer.update(invalid,curved);layer.update(packet(),config);const secondRebuild=!!layer.group.getObjectByName('engineering-rotating');
 layer.update({status:'pending',reason:'independent pending witness'},config);
 const pending={hardware:!!layer.group.getObjectByName('engineering-rotating'),surfaceAbsent:!layer.group.getObjectByName('Accepted numerical surfaces'),controlsWithheld:[...layer.panel.querySelectorAll('select')].every(select=>select.hidden||select.disabled||!!select.closest('[hidden]'))};
 layer.dispose();return {rejected,rebuilt,secondRebuild,pending,remainingChildren:frame.children.length};
}

export function equilibriumSupport(){
 const {frame,layer}=setup();
 const config={...DEFAULT_DOUBLEWELL,initialState:'equilibrium' as const,boundary:'closed' as const,rotationMode:'common' as const,beamEV:0,collisions:false,particlesPerSpecies:8,dt:1e-8,duration:1e-8};
 const state=surfaceState({model:'doublewell-dynamics',settings:config,result:simulateDoublewell(config),acceptedModel:'doublewell-dynamics',acceptedSettings:config});
 layer.update(state,config);const opening=layer.group.getObjectByName('Source body')!.userData.sourceOpeningRadiusM;
 layer.dispose();return {opening,expectedOpening:config.radius*.12,unusedPulseRadius:config.sourceRadius,remainingChildren:frame.children.length};
}
