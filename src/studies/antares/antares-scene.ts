import {metalStudioEnvironment} from './metal-studio-environment.js';
import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {mergeGeometries,toCreasedNormals} from 'three/addons/utils/BufferGeometryUtils.js';
import {TRISO_LAYERS,flowFrame,type TrisoLayerId} from './antares-learning.js';
import {CYCLE_PARTS,type CyclePart} from './antares-equations.js';
import type {AntaresComponentId} from './antares-lessons.js';
import {buildSicSnapshots,type SicSnapshots} from './antares-atoms.js';
export type AntaresView='assembly'|'particle'|'atoms';
/** Fit the corners of each part. One box around all parts leaves too much empty space. */
export function fitAntaresCamera(bounds:T.Box3,aspect:number,mode:AntaresView,parts:T.Box3[]=[bounds]){
 if(bounds.isEmpty()||!Number.isFinite(aspect)||aspect<=0)throw new RangeError('Visible bounds and a positive aspect ratio are required.');
 const target=bounds.getCenter(new T.Vector3()),direction=(mode==='assembly'?new T.Vector3(7,5,-8):new T.Vector3(3.4,2.1,4.2)).normalize();
 const right=new T.Vector3().crossVectors(new T.Vector3(0,1,0),direction).normalize();
 const up=new T.Vector3().crossVectors(direction,right).normalize();
 const tanY=Math.tan(T.MathUtils.degToRad(19)),tanX=tanY*aspect;
 let left=-Infinity,rightEdge=-Infinity,bottom=-Infinity,top=-Infinity;
 for(const {min,max} of parts)for(const x of [min.x,max.x])for(const y of [min.y,max.y])for(const z of [min.z,max.z]){
  const offset=new T.Vector3(x,y,z).sub(target),depth=offset.dot(direction);
  const u=offset.dot(right),v=offset.dot(up);
  left=Math.max(left,depth*tanX-u);rightEdge=Math.max(rightEdge,depth*tanX+u);bottom=Math.max(bottom,depth*tanY-v);top=Math.max(top,depth*tanY+v);
 }
 // Give opposite edges equal margins. Leave more space around the assembly for its label.
 target.addScaledVector(right,(rightEdge-left)/2).addScaledVector(up,(top-bottom)/2);
 const distance=Math.max((left+rightEdge)/(2*tanX),(bottom+top)/(2*tanY));
 return {target,position:target.clone().addScaledVector(direction,distance*(mode==='assembly'?1.32:1.1))};
}
/** Drawing coordinates are illustrative. They do not specify reactor dimensions. */
export function buildAntaresAssembly(){
 const root=new T.Group(),groups=new Map<AntaresComponentId,T.Group>(),picks:T.Mesh<T.BufferGeometry,T.MeshStandardMaterial>[]=[];
 const componentIds=new Map<T.Object3D,AntaresComponentId>(),layerIds=new Map<T.Object3D,TrisoLayerId>();
 const finishes={metal:0xaab0b5,housing:0x555d64,graphite:0x343638,copper:0x7c644c,gold:0x9a8868,dark:0x363b42};
 // One repeatable surface map gives machined metal small roughness and normal changes.
 const surfaceData=new Uint8Array(128*128*4);
 for(let y=0;y<128;y++)for(let x=0;x<128;x++){
  const grain=((x*37+y*17+x*y*13)%29)/28;
  const value=Math.round(217+14*Math.sin(y*Math.PI/4)+5*(grain-.5));
  const i=(y*128+x)*4;surfaceData[i]=surfaceData[i+1]=surfaceData[i+2]=value;surfaceData[i+3]=255;
 }
 const machined=new T.DataTexture(surfaceData,128,128,T.RGBAFormat);
 machined.wrapS=machined.wrapT=T.RepeatWrapping;machined.repeat.set(1,4);
 machined.magFilter=T.LinearFilter;machined.minFilter=T.LinearMipmapLinearFilter;machined.generateMipmaps=true;machined.needsUpdate=true;
 const sharedMaterials=new Map<string,T.MeshStandardMaterial>();
 const ownedGeometries=new Set<T.BufferGeometry>();
 const ownedMaterials=new Set<T.Material>();
 function materialFor(id:AntaresComponentId,color:number,cyclePart?:CyclePart){
  const key=`${id}:${color}:${cyclePart??''}`;
  let material=sharedMaterials.get(key);
  if(!material){
   const isMetal=color!==finishes.graphite&&color!==finishes.dark;
   material=new T.MeshStandardMaterial({color,roughness:color===finishes.graphite?.78:color===finishes.dark?.48:color===finishes.housing?.38:.28,metalness:color===finishes.graphite?.05:color===finishes.dark?.55:1,roughnessMap:isMetal?machined:null,bumpMap:isMetal?machined:null,bumpScale:.00025,side:T.DoubleSide});
   sharedMaterials.set(key,material);ownedMaterials.add(material);
  }
  return material;
 }
 function part(id:AntaresComponentId,g:T.BufferGeometry,color:number,p:[number,number,number],cyclePart?:CyclePart){
  let group=groups.get(id);if(!group){group=new T.Group();groups.set(id,group);root.add(group);}
  ownedGeometries.add(g);
  const mesh=new T.Mesh(g,materialFor(id,color,cyclePart));
  if(cyclePart)mesh.userData.cyclePart=cyclePart;
  mesh.castShadow=true;mesh.receiveShadow=true;mesh.position.set(...p);componentIds.set(mesh,id);group.add(mesh);picks.push(mesh);return mesh;
 }
 function wall(outer:number,inner:number,depth:number,cutaway=false){
  const section=new T.Shape();
  if(cutaway){
   section.absarc(0,0,outer,Math.PI/2,Math.PI*1.9,false);
   section.absarc(0,0,inner,Math.PI*1.9,Math.PI/2,true);section.closePath();
  }else{
   section.absarc(0,0,outer,0,Math.PI*2,false);
   const hole=new T.Path();hole.absarc(0,0,inner,0,Math.PI*2,true);section.holes.push(hole);
  }
  return toCreasedNormals(new T.ExtrudeGeometry(section,{depth,steps:1,curveSegments:48,bevelEnabled:true,bevelThickness:.012,bevelSize:.012,bevelSegments:2}),Math.PI/6);
 }
 function detail(id:AntaresComponentId,geometries:T.BufferGeometry[],color:number,name:string,cyclePart?:CyclePart){
  const mesh=part(id,mergeGeometries(geometries),color,[0,0,0],cyclePart);mesh.name=name;
  for(const geometry of geometries)geometry.dispose();
  return mesh;
 }
 function washer(outer:number,inner:number){
  return new T.LatheGeometry([[inner,-.006],[outer,-.006],[outer,.006],[inner,.006],[inner,-.006]].map(([r,y])=>new T.Vector2(r,y)),24);
 }
 function socketHead(radius:number,depth:number){
  const shape=new T.Shape(),hole=new T.Path();
  for(let i=0;i<6;i++){
   const angle=i*Math.PI/3,x=Math.cos(angle),y=Math.sin(angle);
   if(i===0){shape.moveTo(radius*x,radius*y);hole.moveTo(radius*.42*x,-radius*.42*y);}
   else{shape.lineTo(radius*x,radius*y);hole.lineTo(radius*.42*x,-radius*.42*y);}
  }
  shape.closePath();hole.closePath();shape.holes.push(hole);
  const cylinder=new T.CylinderGeometry(radius,radius,depth/2,6).rotateY(Math.PI/2).translate(0,-depth/4,0);
  const base=cylinder.toNonIndexed();cylinder.dispose();
  const socket=new T.ExtrudeGeometry(shape,{depth:depth/2,bevelEnabled:false}).rotateX(-Math.PI/2);
  const geometry=mergeGeometries([base,socket]);base.dispose();socket.dispose();return geometry;
 }
 const shell=part('shield',wall(1.45,1.36,3.9,true),finishes.housing,[0,0,-1.95]);shell.name='shield-cutaway-wall';
 part('shield',new RoundedBoxGeometry(3.4,.22,4.5,3,.06),finishes.dark,[0,-1.65,0]);
 const fuelGeometry=new T.CylinderGeometry(.22,.22,2.6,6);
 const pipeGeometry=new T.CylinderGeometry(.035,.035,4.3,24);
 for(let x=-2;x<=2;x++)for(let y=-2;y<=2;y++)if(x*x+y*y<6){
  const fuel=part('core',fuelGeometry,finishes.graphite,[x*.43,y*.43,0]);fuel.rotation.x=Math.PI/2;
  const pipe=part('pipes',pipeGeometry,finishes.gold,[x*.43+.12,y*.43, .7]);pipe.rotation.x=Math.PI/2;
 }
 const drumGeometry=new T.CylinderGeometry(.16,.16,2.8,48);
 for(let i=0;i<6;i++){
  const angle=i*Math.PI/3;
  const drum=part('drums',drumGeometry,finishes.copper,[1.15*Math.cos(angle),1.15*Math.sin(angle),0]);drum.rotation.x=Math.PI/2;
 }
 const exchangerPlateGeometry=new RoundedBoxGeometry(2.5,2.5,.035,2,.012);
 for(let i=0;i<10;i++)part('exchanger',exchangerPlateGeometry,finishes.metal,[0,0,2.35+i*.09],'heater');
 const machineGeometry=new T.CylinderGeometry(.5,.5,.9,64);
 for(const [x,z] of [[3,1.7],[3,3.2]]){
  const machine=part('cycle',machineGeometry,finishes.housing,[x,0,z],z===1.7?'compressor':'turbine');machine.rotation.z=Math.PI/2;
 }
 const coolerFins=Array.from({length:9},(_,i)=>new RoundedBoxGeometry(.9,.8,.045,2,.015).translate(3,-1.05,1.9+i*.12));
 detail('cycle',coolerFins,finishes.housing,'cooler-fins','cooler');
 const cycleDuctGeometry=new T.BoxGeometry(1.7,.12,.12);
 for(const z of [1.7,3.2])part('cycle',cycleDuctGeometry,finishes.copper,[1.95,0,z]);
 part('power',new RoundedBoxGeometry(1.2,1.7,1.1,3,.06),finishes.dark,[3,-.1,-1]);
 // These joints and machine surfaces are illustrative, not construction specifications.
 const shieldWashers:T.BufferGeometry[]=[],cycleWashers:T.BufferGeometry[]=[];
 const shieldFlangeGeometry=wall(1.52,1.34,.08);
 const shieldBoltGeometry=socketHead(.045,.065);
 for(const z of [-1.95,1.95]){
  part('shield',shieldFlangeGeometry,finishes.metal,[0,0,z-.04]);
  for(let i=0;i<16;i++){
   const angle=i*Math.PI/8;
   shieldWashers.push(washer(.064,.045).rotateX(Math.PI/2).translate(1.46*Math.cos(angle),1.46*Math.sin(angle),z+Math.sign(z)*.046));
   const bolt=part('shield',shieldBoltGeometry,finishes.metal,[1.46*Math.cos(angle),1.46*Math.sin(angle),z+Math.sign(z)*.06]);bolt.rotation.x=Math.sign(z)*Math.PI/2;bolt.name='shield-socket-head';
  }
 }
 const exchangerRailGeometry=new T.BoxGeometry(2.65,.1,.11);
 for(const z of [2.3,3.21]){
  part('exchanger',exchangerRailGeometry,finishes.dark,[0,1.25,z]);
  part('exchanger',exchangerRailGeometry,finishes.dark,[0,-1.25,z]);
 }
 const exchangerTieGeometry=new T.CylinderGeometry(.045,.045,1.12,12);
 for(const x of [-1.13,1.13])for(const y of [-1.13,1.13]){
  const tie=part('exchanger',exchangerTieGeometry,finishes.copper,[x,y,2.78]);tie.rotation.x=Math.PI/2;
 }
 const cycleFlangeGeometry=new T.CylinderGeometry(.56,.56,.09,48);
 const cycleBoltGeometry=socketHead(.035,.12);
 for(const z of [1.7,3.2]){
  for(const x of [2.55,3.45]){
   const flange=part('cycle',cycleFlangeGeometry,finishes.metal,[x,0,z]);flange.rotation.z=Math.PI/2;
   for(let i=0;i<8;i++){
    const angle=i*Math.PI/4;
    cycleWashers.push(washer(.054,.035).rotateZ(Math.PI/2).translate(x+Math.sign(x-3)*.051,.46*Math.cos(angle),z+.46*Math.sin(angle)));
    const bolt=part('cycle',cycleBoltGeometry,finishes.dark,[x,.46*Math.cos(angle),z+.46*Math.sin(angle)]);bolt.rotation.z=-Math.sign(x-3)*Math.PI/2;bolt.name='cycle-socket-head';
   }
  }
 }
 // Repeated ribs and end bells make the two machine housings distinct from the fuel.
 const ribs:T.BufferGeometry[]=[],endBells:T.BufferGeometry[]=[],joints:T.BufferGeometry[]=[];
 for(const z of [1.7,3.2]){
  for(let i=0;i<7;i++)ribs.push(new T.TorusGeometry(.503,.013,6,48).rotateY(Math.PI/2).translate(2.64+i*.12,0,z));
  joints.push(new T.CylinderGeometry(.519,.519,.045,48).rotateZ(Math.PI/2).translate(3,0,z));
  for(const direction of [-1,1]){
   const profile=[[0,-.035],[.23,-.035],[.33,-.02],[.38,.015],[.38,.04],[.34,.055],[.11,.055],[.11,.10],[0,.10]];
   endBells.push(new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r,y)),48).rotateZ(-direction*Math.PI/2).translate(3+direction*.45,0,z));
  }
 }
 detail('cycle',ribs,finishes.metal,'cycle-housing-ribs');
 detail('cycle',endBells,finishes.housing,'cycle-end-bells');
 detail('cycle',joints,finishes.dark,'cycle-housing-joints');
 // A visible return connection relates the two schematic cycle machines.
 const returnPipe=part('cycle',new T.CylinderGeometry(.09,.09,1.5,20),finishes.copper,[3,0,2.45]);returnPipe.rotation.x=Math.PI/2;
 const powerBarGeometry=new T.BoxGeometry(1.22,.035,.035);
 for(let i=0;i<7;i++)part('power',powerBarGeometry,finishes.metal,[3,-.6+i*.18,-1.57]);
 detail('shield',shieldWashers,finishes.metal,'shield-fastener-washers');
 detail('cycle',cycleWashers,finishes.metal,'cycle-fastener-washers');
 const particle=new T.Group();root.add(particle);particle.visible=false;
 const layerMeshes:T.Mesh<T.BufferGeometry,T.MeshStandardMaterial>[][]=[];
 const colors=[0xbd8655,0x57595a,0x303b3d,0xc5b781,0x354347];
 // Non-overlapping spherical shells expose a common open sector.
 for(let i=0;i<5;i++){
  const outer=.6+i*.23,inner=i===0?0:.6+(i-1)*.23;
  const shape=new T.SphereGeometry(outer,48,32,Math.PI,Math.PI*1.5);
  const layerMaterial=new T.MeshStandardMaterial({color:colors[i],side:T.DoubleSide,roughness:.7});
  ownedGeometries.add(shape);ownedMaterials.add(layerMaterial);
  const mesh=new T.Mesh(shape,layerMaterial);
  layerIds.set(mesh,TRISO_LAYERS[i].id);particle.add(mesh);layerMeshes.push([mesh]);
  if(inner>0){
   for(const phi of [Math.PI,Math.PI*2.5]){
    const points:number[]=[];
    const point=(r:number,theta:number)=>[-r*Math.cos(phi)*Math.sin(theta),r*Math.cos(theta),r*Math.sin(phi)*Math.sin(theta)];
    for(let j=0;j<32;j++){
     const a=j*Math.PI/32,b=(j+1)*Math.PI/32;
     const vertices=[point(inner,a),point(outer,a),point(outer,b),point(inner,a),point(outer,b),point(inner,b)];
     for(const vertex of vertices)points.push(...vertex);
    }
    const faceGeometry=new T.BufferGeometry();faceGeometry.setAttribute('position',new T.Float32BufferAttribute(points,3));faceGeometry.computeVertexNormals();
    ownedGeometries.add(faceGeometry);
    const face=new T.Mesh(faceGeometry,mesh.material);layerIds.set(face,TRISO_LAYERS[i].id);particle.add(face);layerMeshes[i].push(face);
   }
  }
 }
 function highlightCycle(selected?:CyclePart){
  for(const mesh of picks){const part=CYCLE_PARTS.find(item=>item.id===mesh.userData.cyclePart);if(!part)continue;
   mesh.material.emissive.set(part&&(!selected||selected===part.id)?part.color:0);mesh.material.emissiveIntensity=selected?.45:.2;
  }
 }
 function select(id:AntaresComponentId){
  for(const mesh of picks){mesh.material.emissive.setHex(componentIds.get(mesh)===id?0x614321:0);mesh.material.emissiveIntensity=.09;}
  if(id==='cycle')highlightCycle();
 }
 function view(mode:AntaresView,exploded:boolean,cutaway:boolean){
  for(const [id,group] of groups){group.visible=mode==='assembly';group.position.x=exploded?(['shield','drums','core','pipes','exchanger','cycle','power'].indexOf(id)-2)*.55:0;}
  shell.visible=cutaway;particle.visible=mode==='particle';
  // Closed inspection uses a second shell, rather than filling the cutaway with a false window.
  cover.visible=mode==='assembly'&&!cutaway;
  if(mode!=='assembly')flow.visible=false;
 }
 const cover=part('shield',wall(1.45,1.36,3.9),finishes.housing,[0,0,-1.95]);cover.name='shield-closed-wall';cover.visible=false;
 const flow=new T.Group();root.add(flow);flow.visible=false;
 const dotGeometry=new T.SphereGeometry(.075,12,8),dotMaterial=new T.MeshBasicMaterial({color:0xe4b679});
 ownedGeometries.add(dotGeometry);ownedMaterials.add(dotMaterial);
 const dot=new T.Mesh(dotGeometry,dotMaterial);flow.add(dot);
 const routeGeometry=new T.BufferGeometry(),routeMaterial=new T.LineDashedMaterial({color:0xe4b679,dashSize:.12,gapSize:.09});
 ownedGeometries.add(routeGeometry);ownedMaterials.add(routeMaterial);
 const route=new T.Line(routeGeometry,routeMaterial);flow.add(route);
 const flowAnchors:[AntaresComponentId,T.Vector3][]=[['core',new T.Vector3(0,0,-1)],['pipes',new T.Vector3(.7,.4,.9)],['exchanger',new T.Vector3(0,0,2.7)],['cycle',new T.Vector3(3,0,2.5)],['power',new T.Vector3(3,0,-1)]];
 function showFlow(progress:number,enabled:boolean){
  flow.visible=enabled;if(!enabled)return;
  const frame=flowFrame(progress),positions=flowAnchors.map(([id,p])=>p.clone().add(groups.get(id)!.position));
  route.geometry.setFromPoints(positions);route.computeLineDistances();
  const start=positions[Math.max(0,frame.index-1)],end=positions[frame.index];
  dot.position.copy(start).lerp(end,frame.local);select(frame.id);
 }
 function selectLayer(id:TrisoLayerId){
  for(let i=0;i<TRISO_LAYERS.length;i++)for(const mesh of layerMeshes[i]){
   mesh.material.emissive.setHex(TRISO_LAYERS[i].id===id?0x7a5c2d:0);mesh.material.emissiveIntensity=.12;
  }
 }
 // Attach each leader to a component surface, instead of an empty group center.
 const labelAnchors:Record<AntaresComponentId,T.Vector3>={
  shield:new T.Vector3(-.29,1.46,-2.002),drums:new T.Vector3(1.15,.12,-1.4),
  core:new T.Vector3(.43,.43,-1.3),pipes:new T.Vector3(.98,.43,-1.45),
  exchanger:new T.Vector3(1.25,1.15,2.35),cycle:new T.Vector3(3.505,.2,1.7),
  power:new T.Vector3(3.6,.3,-1.2)
 };
 function dispose(){
  for(const geometry of ownedGeometries)geometry.dispose();
  for(const material of ownedMaterials)material.dispose();
  machined.dispose();
  ownedGeometries.clear();ownedMaterials.clear();sharedMaterials.clear();
  root.clear();
 }
 return {root,groups,picks,particle,layerMeshes,componentIds,layerIds,labelAnchors,select,highlightCycle,selectLayer,showFlow,view,dispose};
}
const _anchor=new T.Vector3(),_point=new T.Vector3(),_origin=new T.Vector3(),_direction=new T.Vector3(),_hitPoint=new T.Vector3(),_box=new T.Box3();
const _ray=new T.Raycaster();
function matricesEqual(a:Float32Array,b:ArrayLike<number>){
 for(let i=0;i<16;i++)if(a[i]!==b[i])return false;
 return true;
}
/** A blocked anchor is internal to the visible surface along this viewing ray. */
export function projectAntaresAnchor(
 model:ReturnType<typeof buildAntaresAssembly>,
 camera:T.PerspectiveCamera,
 id:AntaresComponentId,
 options?:{skipMatrixUpdate?:boolean;skipOcclusion?:boolean;previousInternal?:boolean},
){
 if(!options?.skipMatrixUpdate)model.root.updateMatrixWorld(true);
 const group=model.groups.get(id)!;
 group.localToWorld(_anchor.copy(model.labelAnchors[id]));
 _point.copy(_anchor).project(camera);
 const visible=group.visible&&_point.z>=-1&&_point.z<=1;
 if(!visible)return {x:(_point.x+1)/2,y:(1-_point.y)/2,visible:false,internal:false};
 if(options?.skipOcclusion)return {x:(_point.x+1)/2,y:(1-_point.y)/2,visible:true,internal:options.previousInternal??false};
 _origin.setFromMatrixPosition(camera.matrixWorld);
 _direction.copy(_anchor).sub(_origin);
 const distance=_direction.length(),far=Math.max(0,distance-.04);
 let blocked=false;
 if(far>0){
  _ray.set(_origin,_direction.divideScalar(distance));
  _ray.near=0;_ray.far=far;
  const farSq=far*far;
  for(const mesh of model.picks){
   if(!mesh.visible||!mesh.parent?.visible)continue;
   if(!mesh.geometry.boundingBox)mesh.geometry.computeBoundingBox();
   _box.copy(mesh.geometry.boundingBox!).applyMatrix4(mesh.matrixWorld);
   if(!_ray.ray.intersectBox(_box,_hitPoint))continue;
   if(_origin.distanceToSquared(_hitPoint)>farSq)continue;
   if(_ray.intersectObject(mesh,false).length>0){blocked=true;break;}
  }
 }
 return {x:(_point.x+1)/2,y:(1-_point.y)/2,visible:true,internal:blocked};
}
export function createAntaresScene(canvas:HTMLCanvasElement,onSelect:(id:AntaresComponentId)=>void,onLayer:(id:TrisoLayerId)=>void){
 const renderer=new T.WebGLRenderer({canvas,antialias:true});renderer.setPixelRatio(Math.min(devicePixelRatio,2));
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;
 renderer.setClearColor(0x08090b);renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(38,1,.1,100),model=buildAntaresAssembly();scene.add(model.root);
 camera.position.set(7,5,-8);const controls=new OrbitControls(camera,canvas);controls.target.set(.6,0,.6);controls.enableDamping=true;
 // Narrow studio strips give bright rims while the open cavities stay dark.
 const studioEnvironment=()=>metalStudioEnvironment(renderer);
 let environment=studioEnvironment();scene.environment=environment.texture;scene.environmentIntensity=.85;
 scene.add(new T.HemisphereLight(0xe9f1ff,0x17120e,.12));
 const rim=new T.DirectionalLight(0xf4f6ff,2.5);rim.position.set(-3,5,-4);
 rim.castShadow=true;rim.shadow.mapSize.set(1024,1024);rim.shadow.camera.left=-9;rim.shadow.camera.right=9;
 rim.shadow.camera.top=9;rim.shadow.camera.bottom=-9;rim.shadow.camera.near=.5;rim.shadow.camera.far=25;
 rim.shadow.normalBias=.025;rim.shadow.bias=-.0001;scene.add(rim);
 const warm=new T.DirectionalLight(0xe4c9a0,.3);warm.position.set(4,-1,3);scene.add(warm);
 const key=new T.DirectionalLight(0xffffff,.65);key.position.set(2,6,4);scene.add(key);
 let dirty=true,disposed=false,rafId:number|null=null,interacting=false,animating=false,needsDampCheck=false;
 let orbiting=false,lastOcclusionTime=-Infinity,batchRunOcclusion=true;
 const lastInternal=new Map<AntaresComponentId,boolean>();
 const OCCLUSION_INTERVAL_MS=125;
 function cancelFrame(){if(rafId!==null){cancelAnimationFrame(rafId);rafId=null;}}
 function scheduleFrame(){if(disposed||document.hidden||rafId!==null)return;rafId=requestAnimationFrame(frame);}
 function markDirty(){dirty=true;scheduleFrame();}
 // Release old GL handles before Three installs its restored resource caches.
 const onContextLost=()=>{environment.dispose();};
 const onContextRestored=()=>{
  renderer.setClearColor(0x08090b);
  const previous=environment;environment=studioEnvironment();scene.environment=environment.texture;
  const size=renderer.getSize(new T.Vector2());renderer.setViewport(0,0,size.x,size.y);
  previous.dispose();markDirty();
 };
 canvas.addEventListener('webglcontextlost',onContextLost);
 canvas.addEventListener('webglcontextrestored',onContextRestored);
 const onControlsChange=()=>{dirty=true;needsDampCheck=true;scheduleFrame();};
 // Fit each new frame shape until the viewer moves the camera.
 let moved=false;
 const onControlsStart=()=>{moved=true;interacting=true;orbiting=true;scheduleFrame();};
 const onControlsEnd=()=>{
  interacting=false;orbiting=false;lastOcclusionTime=-Infinity;
  hasProjectionState=false;projected.clear();dirty=true;needsDampCheck=true;scheduleFrame();
 };
 controls.addEventListener('change',onControlsChange);
 controls.addEventListener('start',onControlsStart);
 controls.addEventListener('end',onControlsEnd);
 const onVisibilityChange=()=>{
  if(document.hidden)cancelFrame();
  else if(dirty||animating||interacting||needsDampCheck)scheduleFrame();
 };
 document.addEventListener('visibilitychange',onVisibilityChange);
 const ray=new T.Raycaster(),pointer=new T.Vector2();let down:[number,number]=[0,0];
 const onPointerDown=(e:PointerEvent)=>{down=[e.clientX,e.clientY];};
 const onPointerUp=(e:PointerEvent)=>{
  if(currentView==='atoms')return;
  if(Math.hypot(e.clientX-down[0],e.clientY-down[1])>5)return;
  const r=canvas.getBoundingClientRect();pointer.set((e.clientX-r.left)/r.width*2-1,1-(e.clientY-r.top)/r.height*2);
  ray.setFromCamera(pointer,camera);
  if(model.particle.visible){const hit=ray.intersectObjects(model.layerMeshes.flat())[0];const layer=hit?model.layerIds.get(hit.object):undefined;if(layer)onLayer(layer);return;}
  const hit=ray.intersectObjects(model.picks).find(h=>h.object.parent?.visible&&h.object.visible);
  const id=hit?model.componentIds.get(hit.object):undefined;if(id)onSelect(id);
 };
 const onKeyDown=(e:KeyboardEvent)=>{
  if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','+','-'].includes(e.key)){
   e.preventDefault();moved=true;const d=camera.position.clone().sub(controls.target);
   if(e.key==='+'||e.key==='-')d.multiplyScalar(e.key==='+'?.9:1.1);
   else d.applyAxisAngle(new T.Vector3(e.key==='ArrowUp'||e.key==='ArrowDown'?1:0,e.key==='ArrowLeft'||e.key==='ArrowRight'?1:0,0),e.key==='ArrowLeft'||e.key==='ArrowUp'?.1:-.1);
   camera.position.copy(controls.target).add(d);controls.update();markDirty();
  }
 };
 canvas.addEventListener('pointerdown',onPointerDown);
 canvas.addEventListener('pointerup',onPointerUp);
 canvas.addEventListener('keydown',onKeyDown);
 const resize=new ResizeObserver(()=>{
  // A hidden or collapsed canvas has no aspect ratio. Keep the last frame until it has a size again.
  const r=canvas.getBoundingClientRect();if(!r.width||!r.height)return;
  renderer.setSize(r.width,r.height,false);camera.aspect=r.width/r.height;camera.updateProjectionMatrix();markDirty();
  if(!moved)home();
 });resize.observe(canvas);
 let onFrame:((time:number)=>void)|undefined;
 // Project labels from the same camera pose as the rendered frame. Only changed scenes need GPU work.
 function frame(time:number){
  rafId=null;
  if(disposed||document.hidden)return;
  const movedByControls=controls.update();
  if(movedByControls)dirty=true;
  camera.updateMatrixWorld();
  onFrame?.(time);
  if(dirty){dirty=false;renderer.render(scene,camera);}
  if(animating||interacting||movedByControls||dirty||needsDampCheck){
   needsDampCheck=false;
   scheduleFrame();
  }
 }
 scheduleFrame();
 let currentView:AntaresView='assembly',lastExploded=false,lastCutaway=true;
 const projected=new Map<AntaresComponentId,ReturnType<typeof projectAntaresAnchor>>();
 const lastWorld=new Float32Array(16),lastProj=new Float32Array(16);
 let hasProjectionState=false,projView:AntaresView=currentView,projExploded=lastExploded,projCutaway=lastCutaway;
 let atoms:ReturnType<typeof buildSicSnapshots>|undefined;
 function home(){
  moved=false;
  // An update without damping removes the motion that remains from a drag.
  controls.enableDamping=false;controls.update();controls.enableDamping=true;
  const bounds=new T.Box3();
  if(currentView==='atoms'&&atoms)bounds.setFromObject(atoms.root);
  else if(currentView==='particle')bounds.setFromObject(model.particle);
  else for(const group of model.groups.values())bounds.union(new T.Box3().setFromObject(group));
  const parts=currentView==='assembly'?model.picks.map(mesh=>new T.Box3().setFromObject(mesh)):undefined;
  const fit=fitAntaresCamera(bounds,camera.aspect,currentView,parts);camera.position.copy(fit.position);controls.target.copy(fit.target);controls.update();
  hasProjectionState=false;lastOcclusionTime=-Infinity;markDirty();
 }
 function dispose(){
  if(disposed)return;
  disposed=true;cancelFrame();resize.disconnect();
  controls.removeEventListener('change',onControlsChange);
  controls.removeEventListener('start',onControlsStart);
  controls.removeEventListener('end',onControlsEnd);
  controls.dispose();
  canvas.removeEventListener('webglcontextlost',onContextLost);
  canvas.removeEventListener('webglcontextrestored',onContextRestored);
  canvas.removeEventListener('pointerdown',onPointerDown);
  canvas.removeEventListener('pointerup',onPointerUp);
  canvas.removeEventListener('keydown',onKeyDown);
  document.removeEventListener('visibilitychange',onVisibilityChange);
  if(atoms){scene.remove(atoms.root);atoms.dispose();atoms=undefined;}
  model.dispose();environment.dispose();rim.shadow.dispose();renderer.dispose();
 }

 return {...model,home,dispose,
  setAnimating(active:boolean){animating=active;if(active)scheduleFrame();},
  highlightCycle(part?:CyclePart){model.highlightCycle(part);markDirty();},
  select(id:AntaresComponentId){model.select(id);markDirty();},
  selectLayer(id:TrisoLayerId){model.selectLayer(id);markDirty();},
  showFlow(progress:number,enabled:boolean){model.showFlow(progress,enabled);markDirty();},
  setAtomicData(data:SicSnapshots){
   const replacement=buildSicSnapshots(data);
   if(atoms){scene.remove(atoms.root);atoms.dispose();}
   atoms=replacement;atoms.root.visible=currentView==='atoms';scene.add(atoms.root);
   if(currentView==='atoms')home();else markDirty();
  },
  atomicFrame(index:number){atoms?.frame(index);markDirty();},
  onFrame(callback:(time:number)=>void){onFrame=callback;scheduleFrame();},
  project(id:AntaresComponentId){
   const changed=!hasProjectionState||projView!==currentView||projExploded!==lastExploded||projCutaway!==lastCutaway||!matricesEqual(lastWorld,camera.matrixWorld.elements)||!matricesEqual(lastProj,camera.projectionMatrix.elements);
   if(changed){
    projected.clear();
    lastWorld.set(camera.matrixWorld.elements);lastProj.set(camera.projectionMatrix.elements);
    projView=currentView;projExploded=lastExploded;projCutaway=lastCutaway;hasProjectionState=true;
    model.root.updateMatrixWorld(true);
    const now=performance.now();
    batchRunOcclusion=!orbiting||now-lastOcclusionTime>=OCCLUSION_INTERVAL_MS;
    if(batchRunOcclusion)lastOcclusionTime=now;
   }
   let point=projected.get(id);
   if(!point){
    const skipOcclusion=!batchRunOcclusion&&lastInternal.has(id);
    point=projectAntaresAnchor(model,camera,id,{skipMatrixUpdate:true,skipOcclusion,previousInternal:lastInternal.get(id)});
    if(!skipOcclusion)lastInternal.set(id,point.internal);
    projected.set(id,point);
   }
   return point;
  },
  view(mode:AntaresView,exploded:boolean,cutaway:boolean){
   const reframe=mode!==currentView||exploded!==lastExploded;
   model.view(mode,exploded,cutaway);currentView=mode;lastExploded=exploded;lastCutaway=cutaway;
   hasProjectionState=false;lastInternal.clear();lastOcclusionTime=-Infinity;
   if(reframe)home();else markDirty();
   if(atoms)atoms.root.visible=mode==='atoms';
  }};
}
