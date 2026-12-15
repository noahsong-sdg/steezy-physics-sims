import * as THREE from 'three';
import {screenSpacePointHit} from '../../src/studies/marathon/view/apparatus-viewer.js';
import {fixture as createFixture,snapshot,deferredCompilation,projectedAxis,projectedCorners} from './viewer-frame-base.js';

const active:Awaited<ReturnType<typeof createFixture>>[]=[];
async function fixture(...args:Parameters<typeof createFixture>){const h=await createFixture(...args);active.push(h);return h;}
export function dispose(){for(const h of active.reverse())h.dispose();active.length=0;}

const matrices=(h:any)=>[...h.camera.matrixWorld.elements,...h.camera.projectionMatrix.elements];
const status=(h:any)=>h.frame.querySelector('[role="status"]')!.textContent;
export async function initialDraw(accepted=false){
 const h=await fixture({},accepted?viewer=>viewer.updateSurfaceState({status:'ready',snapshot:snapshot()},{radius:.2,length:1}):undefined);
 return {renders:h.renders,rendered:h.renderedCamera,final:matrices(h),reference:h.reference.visible,assembly:!!h.scene.getObjectByName('SI engineering assembly')};
}
export async function failedInitialization(){
 const h=await fixture();h.reference.clear();const failed=await h.viewer.load({model:'empty.glb'});
 h.reference.add(new THREE.Mesh(new THREE.BoxGeometry(1,.18,.18),new THREE.MeshStandardMaterial()));
 const before=h.renders,retried=await h.viewer.load({model:'retry.glb'});
 return {failed,retried,draws:h.renders-before};
}
export async function preparingSurface(){
 const p=deferredCompilation(),h=await fixture({},undefined,p);
 const initial={pending:p.pending.length,renders:h.renders,status:status(h)};
 h.viewer.updateSurfaceState({status:'ready',snapshot:snapshot()},{radius:.2,length:1});
 const pose={position:[.5,1,.6] as [number,number,number],target:[.02,0,0] as [number,number,number]};h.viewer.setCamera(pose);h.viewer.setAnimation(()=>{});
 const waiting={frames:h.frames.size,renders:h.renders};p.pending.shift()!.resolve();await Promise.resolve();
 const changed={pending:p.pending.length,renders:h.renders};p.pending.shift()!.resolve();const loaded=await h.loading;
 return {initial,waiting,changed,loaded,renders:h.renders,frames:h.frames.size,reference:h.reference.visible,positionError:new THREE.Vector3(...h.viewer.cameraPose().position).distanceTo(new THREE.Vector3(...pose.position)),target:h.viewer.cameraPose().target,status:status(h)};
}
export async function obsoletePreparation(){
 const p=deferredCompilation(),h=await fixture({},undefined,p),replacement=h.viewer.load({model:'replacement.glb'});await Promise.resolve();
 const pending=p.pending.length;p.pending.shift()!.resolve();const obsolete=await h.loading;
 h.viewer.setCamera({position:[.5,1,.6],target:[.02,0,0]});const earlyRenders=h.renders;
 p.pending.shift()!.resolve();await Promise.resolve();const changed=p.pending.length;p.pending.shift()!.resolve();
 return {pending,obsolete,earlyRenders,changed,replaced:await replacement,renders:h.renders};
}
export async function disposedPreparation(){
 const p=deferredCompilation(),h=await fixture({},undefined,p);h.viewer.setAnimation(()=>{});h.viewer.dispose();p.pending.shift()!.resolve();
 return {loaded:await h.loading,renders:h.renders,frames:h.frames.size,children:h.frame.children.length};
}
export async function rejectedPreparation(){
 const p=deferredCompilation(),h=await fixture({},undefined,p);h.viewer.setAnimation(()=>{});p.pending.shift()!.reject(new Error('Shader preparation failed'));
 const loaded=await h.loading,failed={loaded,renders:h.renders,frames:h.frames.size,status:status(h)};
 const retry=h.viewer.load({model:'retry.glb'});await Promise.resolve();p.pending.shift()!.resolve();
 return {failed,retried:await retry,renders:h.renders};
}
export async function cameraTransactions(){
 const h=await fixture(),changes=[];
 for(const change of [()=>h.viewer.setCamera({position:[.5,1,.6],target:[.02,0,0]}),()=>h.resize(500,600),()=>h.viewer.reset()]){
  const before=h.renders;change();const immediate=h.renders-before;h.step(100);changes.push({immediate,draws:h.renders-before,rendered:h.renderedCamera,final:matrices(h)});
 }
 const before=h.renders;h.viewer.canvas.dispatchEvent(new h.win.KeyboardEvent('keydown',{key:'ArrowRight'}));h.step(200);
 return {changes,userDraws:h.renders-before};
}
export async function pairedCameras(){
 let a:any,b:any;const events:string[]=[];
 a=await fixture({onCamera:(pose:any)=>{events.push('a');b?.viewer.setCamera(pose);}});
 b=await fixture({onCamera:(pose:any)=>{events.push('b');a.viewer.setCamera(pose);}});
 const initialEvents=[...events];b.viewer.setCamera(a.viewer.cameraPose());const initial=a.viewer.cameraPose(),resizes=[];
 for(const [width,height]of [[500,600],[250,800],[1000,600]]){a.resize(width,height);b.resize(width,height);resizes.push({events:[...events],distance:a.camera.position.distanceTo(b.camera.position)});}
 const restoredDistance=a.camera.position.distanceTo(new THREE.Vector3(...initial.position));a.viewer.canvas.dispatchEvent(new a.win.KeyboardEvent('keydown',{key:'ArrowRight'}));
 return {initialEvents,resizes,restoredDistance,lastEvent:events.at(-1),synchronizedDistance:a.camera.position.distanceTo(b.camera.position)};
}
export async function framing(){
 const h=await fixture(),before=[...new THREE.Box3().setFromObject(h.reference).min.toArray(),...new THREE.Box3().setFromObject(h.reference).max.toArray()],corners=[projectedCorners(h.reference,h.camera)];
 h.resize(390,844);h.step(100);corners.push(projectedCorners(h.reference,h.camera));const after=[...new THREE.Box3().setFromObject(h.reference).min.toArray(),...new THREE.Box3().setFromObject(h.reference).max.toArray()];
 h.viewer.updateSurfaceState({status:'ready',snapshot:snapshot()},{radius:.2,length:1});h.step(116);corners.push(projectedCorners(h.scene.getObjectByName('SI engineering assembly')!,h.camera));
 const scalePerson=!!h.scene.getObjectByName('5 foot 9 scale person');h.reference.clear();return {before,after,corners,scalePerson,empty:await h.viewer.load({model:'empty.glb'})};
}
export async function orbitFrame(){
 const h=await fixture(),axis=projectedAxis(h.camera,new THREE.Vector3(-.5,0,0),new THREE.Vector3(.5,0,0));
 h.viewer.updateSurfaceState({status:'ready',snapshot:snapshot()},{radius:.2,length:1});const group=h.scene.getObjectByName('SI engineering assembly')!;
 const acceptedAxis=projectedAxis(h.camera,new THREE.Vector3().applyMatrix4(group.matrixWorld),new THREE.Vector3(0,0,1).applyMatrix4(group.matrixWorld));
 const upError=h.camera.up.distanceTo(new THREE.Vector3(0,0,-1)),controls=h.history.length,localDirection=h.camera.position.clone().sub(h.controls.target).normalize().transformDirection(group.matrixWorld.clone().invert());
 const before=h.camera.position.clone();h.controls.update();const updateDrift=h.camera.position.distanceTo(before),target=h.controls.target.clone();
 h.viewer.canvas.dispatchEvent(new h.win.KeyboardEvent('keydown',{key:'ArrowRight'}));const userMovement=h.camera.position.distanceTo(before),targetDrift=h.controls.target.distanceTo(target);
 h.viewer.reset();const resetError=h.camera.position.distanceTo(before);h.viewer.setPending(true);
 return {axis:axis.toArray(),acceptedAxis:acceptedAxis.toArray(),upError,controls,localDirection:localDirection.toArray(),updateDrift,userMovement,targetDrift,resetError,pendingControls:h.history.length,pendingUpError:h.camera.up.distanceTo(new THREE.Vector3(0,0,-1))};
}
export async function resizeRepresentations(){
 const h=await fixture(),representations=[];
 for(const accepted of [false,true]){
  h.resize(1000,600);if(accepted)h.viewer.updateSurfaceState({status:'ready',snapshot:snapshot()},{radius:.2,length:1});h.viewer.reset();
  const root=accepted?h.scene.getObjectByName('SI engineering assembly')!:h.reference,corners=[];
  for(const [width,height]of [[600,600],[250,800],[1000,600]]){h.resize(width,height);corners.push(projectedCorners(root,h.camera));}
  h.viewer.focus('vessel');const target=h.controls.target.clone();h.viewer.canvas.dispatchEvent(new h.win.KeyboardEvent('keydown',{key:'ArrowRight'}));h.viewer.canvas.dispatchEvent(new h.win.KeyboardEvent('keydown',{key:'+'}));
  const offset=h.camera.position.clone().sub(target),vertical=THREE.MathUtils.degToRad(h.camera.fov),ratio=Math.sin(vertical/2)/Math.sin(Math.atan(Math.tan(vertical/2)*250/800));
  h.resize(250,800);const targetError=h.controls.target.distanceTo(target),zoomError=h.camera.position.clone().sub(target).distanceTo(offset.multiplyScalar(ratio));let updateDrift=0;
  if(accepted){const before=h.camera.position.clone();h.viewer.updateSurfaceState({status:'ready',snapshot:{...snapshot(),timeS:1}},{radius:.2,length:1});updateDrift=h.camera.position.distanceTo(before);}
  representations.push({accepted,corners,targetError,zoomError,updateDrift});
 }
 return representations;
}
export async function shadows(){
 const h=await fixture(),key=h.scene.children.find((n:any)=>n.isDirectionalLight&&n.castShadow) as THREE.DirectionalLight;
 const initial={key:!!key,hardwareCast:(h.reference.children[0] as THREE.Mesh).castShadow,far:key.shadow.camera.far,near:key.shadow.camera.near};
 h.viewer.updateSurfaceState({status:'ready',snapshot:snapshot()},{radius:.2,length:1});const numericalShadows:boolean[]=[];
 h.scene.getObjectByName('SI engineering assembly')!.traverse((n:any)=>{if(n.isMesh&&n.userData.quantitativeOnly)numericalShadows.push(n.castShadow);});
 const bounds={left:key.shadow.camera.left,right:key.shadow.camera.right,near:key.shadow.camera.near,far:key.shadow.camera.far};h.resize(320,740);const cameraLength=h.camera.position.length();
 let released=false;const dispose=key.shadow.dispose.bind(key.shadow);key.shadow.dispose=()=>{released=true;dispose();};h.viewer.dispose();return {initial,numericalShadows,bounds,cameraLength,released};
}
export async function impactPicking(){
 const h=await fixture(),s=snapshot();s.fields=[];s.impacts=[{speciesIndex:0,destination:'wall',timeS:.01,kineticEV:10,positionM:[0,-.2,.5]},{speciesIndex:1,destination:'end',timeS:.02,kineticEV:20,positionM:[0,.2,.5]},{speciesIndex:2,destination:'source',timeS:.03,kineticEV:30,positionM:[.02,-.2,.5]}] as any;
 h.viewer.updateSurfaceState({status:'ready',snapshot:s},{radius:.2,length:1});const view=h.frame.querySelector('select[aria-label="3D result layer"]') as HTMLSelectElement;view.value='impacts';view.dispatchEvent(new h.win.Event('change'));
 h.camera.position.set(.5,2,0);h.controls.target.set(.5,0,0);h.controls.update();h.camera.updateMatrixWorld();h.scene.updateMatrixWorld(true);
 const assembly=h.scene.getObjectByName('SI engineering assembly')!,points=assembly.getObjectByProperty('isPoints',true) as THREE.Points,blocker=new THREE.Mesh(new THREE.BoxGeometry(.12,.05,.12),new THREE.MeshStandardMaterial());
 blocker.position.set(0,.5,.5);blocker.userData.componentId='vessel';assembly.add(blocker);assembly.updateWorldMatrix(true,true);
 const ray=new THREE.Raycaster();ray.params.Points.threshold=.1;ray.setFromCamera(new THREE.Vector2(),h.camera);
 const hits=ray.intersectObject(assembly,true).filter(hit=>{for(let n:THREE.Object3D|null=hit.object;n;n=n.parent)if(!n.visible)return false;return screenSpacePointHit(hit,h.camera,new THREE.Vector2(),h.bounds());});
 const nearestHardware=!!(hits[0]!.object as THREE.Mesh).isMesh,rearHit=hits.some(hit=>hit.object===points&&hit.index===0),offPixelHit=hits.some(hit=>hit.object===points&&hit.index===2);
 h.click(500,300);const firstReading=h.frame.textContent,firstSelection=[...h.selected];
 h.viewer.updateSurfaceState({status:'ready',snapshot:{...s,impacts:[s.impacts[0],s.impacts[2]]}},{radius:.2,length:1});h.click(500,300);const rearReading=h.frame.textContent;h.click(510,300);
 const selected=h.selected.at(-1),impactRepresentation=h.representations.at(-1);view.value='hardware';view.dispatchEvent(new h.win.Event('change'));
 return {nearestHardware,rearHit,offPixelHit,renderOrder:points.renderOrder,depthTest:(points.material as THREE.PointsMaterial).depthTest,firstReading,firstSelection,rearReading,selected,impactRepresentation,hardwareRepresentation:h.representations.at(-1)};
}
export async function pausedBatch(){
 const h=await fixture(),before=h.renders;h.viewer.select('vessel');h.viewer.refresh();h.viewer.resize();h.viewer.refresh();h.viewer.setCamera({position:[.5,1,.6],target:[.02,0,0]});h.viewer.updateSurfaceState({status:'ready',snapshot:snapshot()},{radius:.2,length:1});
 const waiting={draws:h.renders-before,frames:h.frames.size};h.step(100);return {waiting,draws:h.renders-before,frames:h.frames.size,reference:h.reference.visible,assembly:!!h.scene.getObjectByName('SI engineering assembly'),rendered:h.renderedCamera,final:matrices(h)};
}
export async function animationDraws(){
 const h=await fixture(),before=h.renders;let count=0;h.viewer.refresh();h.viewer.setAnimation(()=>{h.reference.position.x=++count;h.viewer.refresh();h.viewer.refresh();if(count===2)h.viewer.setAnimation(null);});const initialFrames=h.frames.size,steps=[];
 for(const time of [100,116]){h.step(time);steps.push({draws:h.renders-before,x:h.reference.matrixWorld.elements[12],frames:h.frames.size});}return {initialFrames,steps};
}
export async function staleDraws(){
 const h=await fixture(),before=h.renders;h.viewer.refresh();h.visibility(true);const hiddenFrames=h.frames.size;h.step(100);const hiddenDraws=h.renders-before;h.viewer.refresh();const refreshedFrames=h.frames.size;
 h.visibility(false);const visibleFrames=h.frames.size;h.step(200);const visibleDraws=h.renders-before;h.viewer.refresh();await h.viewer.load({model:'replacement.glb'});const replacement={frames:h.frames.size,draws:h.renders-before};
 h.viewer.refresh();h.viewer.dispose();const disposedFrames=h.frames.size;h.step(300);return {hiddenFrames,hiddenDraws,refreshedFrames,visibleFrames,visibleDraws,replacement,disposedFrames,disposedDraws:h.renders-before};
}
export async function componentMotion(){
 const h=await fixture(),before=h.renders;h.viewer.focus('vessel',{animate:true});const steps=[];
 for(const time of [100,275,450]){h.step(time);steps.push({draws:h.renders-before,rendered:h.renderedCamera,final:matrices(h)});}return {steps,frames:h.frames.size};
}
export async function inactiveDraws(){
 const h=await fixture(),before=h.renders;h.viewer.refresh();h.viewer.setActive(false);h.viewer.refresh();const inactiveFrames=h.frames.size;h.viewer.setCamera({position:[.5,1,.6],target:[.02,0,0]});const changedFrames=h.frames.size;h.viewer.setActive(true);const activeFrames=h.frames.size;h.step(100);
 return {inactiveFrames,changedFrames,activeFrames,draws:h.renders-before,rendered:h.renderedCamera,final:matrices(h)};
}
