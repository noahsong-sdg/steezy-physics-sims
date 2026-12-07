import * as T from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {metalStudioEnvironment} from './metal-studio-environment.js';
import {LATTICE,type BeamResult} from './beam-transport.js';
/** Longitudinal geometry is in metres. Transverse geometry is enlarged 80 times. */
export function mountBeamScene(canvas:HTMLCanvasElement,onSelect:(name:string)=>void){
 const renderer=new T.WebGLRenderer({canvas,antialias:true});renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.setClearColor(0x0a0b0d);
 renderer.toneMapping=T.ACESFilmicToneMapping;renderer.outputColorSpace=T.SRGBColorSpace;
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(38,1,.001,20),controls=new OrbitControls(camera,canvas);
 camera.position.set(1.7,.9,1.6);controls.target.set(.65,0,0);controls.update();
 const environment=metalStudioEnvironment(renderer);scene.environment=environment.texture;scene.environmentIntensity=.85;
 const key=new T.DirectionalLight(0xf4f6ff,2.5);key.position.set(-1,3,2);scene.add(key,new T.HemisphereLight(0xe9f1ff,0x17120e,.12));
 const hardware=new T.Group(),data=new T.Group();scene.add(hardware,data);
 const picks:T.Mesh[]=[],colors=[0x9da2ab,0xd99352,0x9da2ab,0x747c89,0x9da2ab];
 let moved=false,dirty=true,geometryKey='',selected='Entrance drift';
 function select(name:string){selected=name;for(const mesh of picks){const material=mesh.material as T.MeshStandardMaterial;material.emissive.setHex(mesh.userData.name===name?0x50331b:0x000000);material.emissiveIntensity=.45;material.color.setHex(mesh.userData.name===name?0x91979c:0x41474e);}dirty=true;}
 controls.addEventListener('start',()=>{moved=true;});controls.addEventListener('change',()=>{dirty=true;});
 function clear(group:T.Group){for(const node of [...group.children]){group.remove(node);node.traverse(n=>{if(n instanceof T.Mesh||n instanceof T.Line){const drawable=n as T.Mesh<T.BufferGeometry,T.Material|T.Material[]>;drawable.geometry.dispose();for(const m of Array.isArray(drawable.material)?drawable.material:[drawable.material])m.dispose();}});}}
 function update(result:BeamResult){
  clear(data);const nextKey=`${result.parameters.aperture}:${result.parameters.offset}`;if(nextKey!==geometryKey){geometryKey=nextKey;clear(hardware);picks.length=0;let s=0;
  const metal=new T.MeshStandardMaterial({color:0x555d64,metalness:1,roughness:.3});
  LATTICE.forEach((element,i)=>{
   const radius=result.parameters.aperture*80;
   const mesh=new T.Mesh(new T.CylinderGeometry(radius+.015,radius+.015,element.length,48,1,true,Math.PI*.25,Math.PI*1.5),metal.clone());
   mesh.rotation.z=Math.PI/2;mesh.position.x=s+element.length/2;mesh.userData.name=element.name;hardware.add(mesh);picks.push(mesh);
   if(element.sign){
    for(let j=0;j<4;j++){
     const angle=j*Math.PI/2,coil=new T.Mesh(new T.BoxGeometry(element.length*.8,.035,.045),new T.MeshStandardMaterial({color:colors[i],metalness:1,roughness:.35}));
     coil.position.set(s+element.length/2,(radius+.045)*Math.sin(angle)+result.parameters.offset*80,(radius+.045)*Math.cos(angle));hardware.add(coil);
    }
   }
   for(const x of [s,s+element.length]){
    const flange=new T.Mesh(new T.TorusGeometry(radius+.023,.009,8,48),metal.clone());flange.rotation.y=Math.PI/2;flange.position.x=x;hardware.add(flange);
    for(let j=0;j<8;j++){const a=j*Math.PI/4,bolt=new T.Mesh(new T.CylinderGeometry(.004,.004,.012,6),metal.clone());bolt.rotation.z=Math.PI/2;bolt.position.set(x,(radius+.023)*Math.sin(a),(radius+.023)*Math.cos(a));hardware.add(bolt);}
   }s+=element.length;
  });metal.dispose();select(selected);}
  result.paths.forEach(path=>{const line=new T.Line(new T.BufferGeometry().setFromPoints(path.map(p=>new T.Vector3(p.s,p.x*80,p.y*80))),new T.LineBasicMaterial({color:0xd99352,transparent:true,opacity:.7}));data.add(line);});
  for(const loss of result.losses.slice(0,128)){const dot=new T.Mesh(new T.SphereGeometry(.006,6,4),new T.MeshBasicMaterial({color:0xe98e9f}));dot.position.set(loss.s,loss.x*80,loss.y*80);data.add(dot);}
  canvas.dataset.losses=String(result.losses.length);dirty=true;
 }
 const observer=new ResizeObserver(()=>{const box=canvas.getBoundingClientRect();if(!box.width||!box.height)return;renderer.setSize(box.width,box.height,false);camera.aspect=box.width/box.height;camera.updateProjectionMatrix();dirty=true;});observer.observe(canvas);
 const ray=new T.Raycaster(),pointer=new T.Vector2();let down=[0,0];
 canvas.addEventListener('pointerdown',e=>{down=[e.clientX,e.clientY];});
 canvas.addEventListener('pointerup',e=>{if(Math.hypot(e.clientX-down[0],e.clientY-down[1])>5)return;const r=canvas.getBoundingClientRect();pointer.set((e.clientX-r.left)/r.width*2-1,1-2*(e.clientY-r.top)/r.height);ray.setFromCamera(pointer,camera);const hit=ray.intersectObjects(picks)[0];if(hit)onSelect(String(hit.object.userData.name));});
 canvas.addEventListener('keydown',e=>{if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','+','-'].includes(e.key))return;e.preventDefault();const d=camera.position.clone().sub(controls.target);if(e.key==='+'||e.key==='-')d.multiplyScalar(e.key==='+'?.9:1.1);else d.applyAxisAngle(new T.Vector3(e.key==='ArrowUp'||e.key==='ArrowDown'?1:0,e.key==='ArrowLeft'||e.key==='ArrowRight'?1:0,0),e.key==='ArrowLeft'||e.key==='ArrowUp'?.12:-.12);camera.position.copy(controls.target).add(d);moved=true;dirty=true;});
 renderer.setAnimationLoop(()=>{if(!canvas.isConnected)return;if(moved)controls.update();if(dirty){dirty=false;renderer.render(scene,camera);}});
 return {update,select};
}
