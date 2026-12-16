import * as T from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {readVacancies,buildStaticStructure,type StaticStructure} from './antares-vacancies.js';

export function vacancyCellReading(structure:StaticStructure,perfect:StaticStructure){
 const lengths=structure.boundsA.map(b=>b[1]-b[0]),volume=lengths.reduce((a,b)=>a*b,1);
 const reference=perfect.boundsA.reduce((v,b)=>v*(b[1]-b[0]),1);
 return `Cell lengths x, y, z: ${lengths.map(x=>x.toFixed(6)).join(', ')} Å. Volume / matched perfect-cell volume: ${(volume/reference).toFixed(9)}. Camera fitting changes magnification, not these dimensions.`;
}

export function mountVacancyLesson(host:HTMLElement){
 const section=document.createElement('section');section.id='vacancy-lesson';section.className='material-path';
 section.innerHTML=`<p class="eyebrow">Materials / Static benchmark</p><h2>Calculate the energy required to remove one atom</h2><p>A vacancy is an empty atomic site. Compare actual structures from the zero-temperature potential check.</p><p>The classical potential gives approximately 1.9 eV for carbon removal and 4.55 eV for silicon removal. The same source reports DFT values of 4.2–5.11 eV and 8.01–8.2 eV.</p><label for="vacancy-species">Removed species</label> <select id="vacancy-species"><option value="0">Carbon</option><option value="1">Silicon</option></select> <label for="vacancy-state">Structure</label> <select id="vacancy-state"><option value="perfect">Perfect cell</option><option value="initial">After removal and small displacement</option><option value="relaxed">Relaxed vacancy</option></select> <button id="vacancy-home">Reset atomic view</button><label><input id="vacancy-cutaway" type="checkbox" checked> Cut through the vacancy site</label><div class="canvas-wrap"><canvas id="vacancy-canvas" tabindex="0" aria-label="Static SiC structure. Drag to orbit. Use arrow keys to turn and plus or minus to zoom."></canvas></div><p id="vacancy-status" role="status">Loading static structures…</p><p id="vacancy-energy"></p><p id="vacancy-cell-size"></p><details><summary>Inspect the formation-energy calculation</summary><p>Eᶠ = E(defect) − E(perfect) + μ(removed species).</p><p id="vacancy-terms"></p><p id="vacancy-reference"></p><p>The chemical reference balances the removed atom. Subtract matched total energies before adding this reference. Rounded energy per atom can cause a large error when multiplied by all lattice sites.</p><p>Displayed terms are rounded. The check uses the full recorded precision.</p></details><p>Gold: silicon. Blue: carbon. Radii identify species. Coordinates and cell lengths use angstroms. The outlined sphere marks the removed site in the perfect-cell reference. The cutaway hides atoms on one side of a fixed plane.</p><p>The initial vacancy includes the recorded small random displacement. The relaxed cell can change size. Each selection shows a separate configuration, with no interpolated motion.</p><p id="vacancy-checks"></p><p>Formation energy measures the energy cost of removal, with a chemical reference for the removed species. This check uses the source equation at Δμ = 0.</p><p><a id="vacancy-source" href="https://doi.org/10.1103/PhysRevB.71.035211"></a></p><p><a href="/data/antares-sic-vacancies.json" download>Download structures, energies, and source hashes</a></p>`;
 host.append(section);
 const get=<E extends HTMLElement>(id:string)=>section.querySelector<E>(`#${id}`)!;
 const selectors=[get<HTMLSelectElement>('vacancy-species'),get<HTMLSelectElement>('vacancy-state')];
 const homeButton=get<HTMLButtonElement>('vacancy-home');
 for(const control of [...selectors,homeButton])control.disabled=true;
 let disposed=false,cleanup:(()=>void)|undefined;
 const abort=new AbortController();
 const onPageHide=(event:PageTransitionEvent)=>{if(!event.persisted)dispose();};
 window.addEventListener('pagehide',onPageHide);
 function dispose(){
  if(disposed)return;
  disposed=true;
  abort.abort();
  window.removeEventListener('pagehide',onPageHide);
  cleanup?.();cleanup=undefined;
 }
 void (async()=>{
  try{
   const response=await fetch('/data/antares-sic-vacancies.json',{signal:abort.signal});if(!response.ok)throw new Error('Static record download failed.');
   const raw:unknown=await response.json();
   if(disposed)return;
   const data=readVacancies(raw);
   const canvas=get<HTMLCanvasElement>('vacancy-canvas'),renderer=new T.WebGLRenderer({canvas,antialias:true});renderer.setPixelRatio(Math.min(devicePixelRatio,2));
   const world=new T.Scene();world.background=new T.Color(0x10201f);
   world.add(new T.HemisphereLight(0xffffff,0x344b46,2.6));const light=new T.DirectionalLight(0xffffff,2);light.position.set(15,25,30);world.add(light);
   const camera=new T.PerspectiveCamera(38,1,.1,500),controls=new OrbitControls(camera,canvas);controls.enableDamping=false;
   let dirty=false,rafId:number|null=null;
   function cancelRender(){if(rafId!==null){cancelAnimationFrame(rafId);rafId=null;}}
   function flushRender(){
    rafId=null;
    if(disposed||document.hidden||!dirty)return;
    dirty=false;renderer.render(world,camera);
   }
   function render(){
    dirty=true;
    if(disposed||document.hidden||rafId!==null)return;
    rafId=requestAnimationFrame(flushRender);
   }
   const onVisibilityChange=()=>{if(document.hidden)cancelRender();else if(dirty)render();};
   document.addEventListener('visibilitychange',onVisibilityChange);
   controls.addEventListener('change',render);
   let model:ReturnType<typeof buildStaticStructure>|undefined;
   const cutaway=get<HTMLInputElement>('vacancy-cutaway');
   const plane=new T.Plane(new T.Vector3(0,0,-1),0);
   function clip(){renderer.clippingPlanes=cutaway.checked?[plane]:[];render();}
   cutaway.addEventListener('change',clip);
   const markerGeometry=new T.SphereGeometry(.85,16,12),markerMaterial=new T.MeshBasicMaterial({color:0xffbd67,wireframe:true});
   const marker=new T.Mesh(markerGeometry,markerMaterial);world.add(marker);
   function home(){const r=data.structures[Number(selectors[0].value)],s=r[selectors[1].value as 'perfect'|'initial'|'relaxed'];const length=Math.max(...s.boundsA.map(b=>b[1]-b[0]));camera.position.set(length*1.6,length*1.2,length*1.6);controls.target.set(0,0,0);controls.update();render();}
   function draw(){
    const r=data.structures[Number(selectors[0].value)],state=selectors[1].value as 'perfect'|'initial'|'relaxed',s=r[state];
    if(model){world.remove(model.root);model.dispose();}model=buildStaticStructure(s);world.add(model.root);
    marker.visible=state!=='perfect';marker.position.set(...r.removedPositionA.map((x,j)=>x-(s.boundsA[j][0]+s.boundsA[j][1])/2) as [number,number,number]);
    plane.constant=marker.position.z+1;clip();
    get('vacancy-status').textContent=`Static configuration · ${s.species.length} atoms · ${state==='perfect'?'perfect cell':state==='initial'?'initial vacancy':'relaxed vacancy'}. Static defect structures and formation energies.`;
    get('vacancy-cell-size').textContent=vacancyCellReading(s,r.perfect);
    get('vacancy-energy').textContent=`Relaxed ${r.removedType===2?'carbon':'silicon'} vacancy formation energy: ${r.formationEnergyEV.toFixed(6)} eV. This energy belongs to the relaxed structure.`;
    const terms=r.formationTerms,number=(value:number)=>value.toFixed(9);
    get('vacancy-terms').textContent=`${number(terms.defectEnergyEV)} − (${number(terms.perfectEnergyEV)}) + (${number(terms.chemicalPotentialEV)}) = ${r.formationEnergyEV.toFixed(6)} eV.`;
    const refs=data.elementalChemicalPotentialsEVPerAtom;
    get('vacancy-reference').textContent=`Bulk references: μ(Si, bulk) = ${number(refs.Si)} eV/atom; μ(C, bulk) = ${number(refs.C)} eV/atom. μ(SiC) = 2 × E(perfect) / ${r.perfect.species.length} = ${number(2*terms.perfectEnergyEV/r.perfect.species.length)} eV per SiC formula unit. At Δμ = 0, μ(removed ${r.removedType===1?'Si':'C'}) = [μ(SiC) ${r.removedType===1?'+':'−'} μ(Si, bulk) ${r.removedType===1?'−':'+'} μ(C, bulk)] / 2.`;
    home();
   }
   get('vacancy-checks').textContent=`Potential implementation check: ${Object.values(data.checks).filter(Boolean).length} of ${Object.keys(data.checks).length} checks passed. `;
   get('vacancy-source').textContent=data.source;
   selectors.forEach(control=>control.addEventListener('change',draw));
   homeButton.addEventListener('click',home);
   const observer=new ResizeObserver(()=>{const rect=canvas.getBoundingClientRect();if(!rect.width||!rect.height)return;renderer.setSize(rect.width,rect.height,false);camera.aspect=rect.width/rect.height;camera.updateProjectionMatrix();render();});
   observer.observe(canvas);
   const onKeyDown=(event:KeyboardEvent)=>{if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','+','-'].includes(event.key))return;event.preventDefault();const offset=camera.position.clone().sub(controls.target);if(event.key==='+'||event.key==='-')offset.multiplyScalar(event.key==='+'?.9:1.1);else offset.applyAxisAngle(new T.Vector3(event.key==='ArrowUp'||event.key==='ArrowDown'?1:0,event.key==='ArrowLeft'||event.key==='ArrowRight'?1:0,0),event.key==='ArrowLeft'||event.key==='ArrowUp'?.1:-.1);camera.position.copy(controls.target).add(offset);controls.update();render();};
   canvas.addEventListener('keydown',onKeyDown);
   cleanup=()=>{
    cancelRender();observer.disconnect();
    document.removeEventListener('visibilitychange',onVisibilityChange);
    controls.removeEventListener('change',render);controls.dispose();
    cutaway.removeEventListener('change',clip);
    selectors.forEach(control=>control.removeEventListener('change',draw));
    homeButton.removeEventListener('click',home);
    canvas.removeEventListener('keydown',onKeyDown);
    if(model){world.remove(model.root);model.dispose();model=undefined;}
    world.remove(marker);markerGeometry.dispose();markerMaterial.dispose();
    renderer.dispose();
   };
   for(const control of [...selectors,homeButton])control.disabled=false;
   draw();
  }catch(error){
   if(disposed||(error instanceof DOMException&&error.name==='AbortError'))return;
   get('vacancy-status').textContent='The static structure view could not be loaded. No vacancy result is shown.';
  }
 })();
 return {dispose};
}
