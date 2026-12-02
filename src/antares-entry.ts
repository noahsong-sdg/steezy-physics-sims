import './antares.css';
import './antares-workspace.css';
import './ui/tokens.css';
import './ui/shell.css';
import './select-menu.css';
import {mountSelectMenus} from './select-menu.js';
import {mountAtomShell, DEFAULT_SCOPES} from './ui/shell.js';
import {antaresPage,legacyAntaresDestination,addAntaresHeading} from './antares-workspace.js';
const page=antaresPage(location.pathname);
function mountShell(){
 const oldHeader=document.querySelector('body > header');
 const host=document.createElement('div');host.id='atom-shell';
 if(oldHeader)oldHeader.replaceWith(host);else document.body.prepend(host);
 mountAtomShell(host,{active:'antares',scope:DEFAULT_SCOPES.antares});
}
mountSelectMenus(document);
if(page==='index'&&location.hash){location.replace(legacyAntaresDestination(location.hash)!);}
else if(page==='reactor'||page==='materials')void import('./antares-ui.js').then(mountShell);
else if(page==='accelerator')void import('./antares-accelerator-page.js').then(mountShell);
else{
 mountShell();addAntaresHeading('Antares reactor');
 const main=document.querySelector('main')!;
 for(const child of [...main.children])if(!child.matches('.intro'))child.remove();
 const cards=document.createElement('section');cards.className='antares-subjects';cards.setAttribute('aria-label','Select an Antares subject');
 cards.innerHTML=[
  ['reactor','Reactor','Inspect the core, heat pipes, heat exchanger, and power equipment. Connect each component to its equation and engineering limits.'],
  ['materials','Materials','Inspect TRISO layers and recorded SiC atoms. Calculate conductivity from reservoir energy and temperature gradients. Test the limits of each record.'],
  ['accelerator','Accelerator','Inspect a generic accelerator. Connect each hardware region to a test-particle equation. Compare charged and neutral particles.'],
 ].map(([id,title,text])=>`<article><a class="canvas-wrap preview-link" href="/antares-${id}.html" aria-label="Open the ${id} lesson"><canvas id="preview-${id}" aria-label="${id==='materials'?'Generic TRISO particle':id==='reactor'?'Illustrative reactor':'Generic accelerator'} preview. Drag to orbit."></canvas></a><h2><a href="/antares-${id}.html">${title}</a></h2><p>${text}</p></article>`).join('');main.append(cards);
 for(const link of cards.querySelectorAll<HTMLAnchorElement>('.preview-link')){let down=[0,0];link.addEventListener('pointerdown',e=>{down=[e.clientX,e.clientY];});link.addEventListener('click',e=>{if(e.detail&&Math.hypot(e.clientX-down[0],e.clientY-down[1])>5)e.preventDefault();});}
 void Promise.all([import('./antares-scene.js'),import('./antares-accelerator-scene.js')]).then(([reactor,accelerator])=>{
  for(const id of ['reactor','materials'] as const){
   const canvas=document.getElementById(`preview-${id}`) as HTMLCanvasElement;
   try{const scene=reactor.createAntaresScene(canvas,()=>{},()=>{});if(id==='materials'){scene.view('particle',false,true);scene.selectLayer('sic');}}catch{canvas.replaceWith(Object.assign(document.createElement('p'),{textContent:'Open the lesson to inspect the model and calculations.'}));}
  }
  try{accelerator.createAcceleratorScene(document.getElementById('preview-accelerator') as HTMLCanvasElement,()=>{});}catch{document.getElementById('preview-accelerator')!.replaceWith(Object.assign(document.createElement('p'),{textContent:'Open the accelerator lesson to inspect the calculations.'}));}
 });
}
