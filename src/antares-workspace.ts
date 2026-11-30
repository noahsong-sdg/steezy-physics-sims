import {equationButton,mountAntaresDerivations} from './antares-derivations.js';
import {MATERIALS_READING,readingParagraphs} from './antares-reading.js';
export type AntaresPage='reactor'|'materials'|'accelerator';
export const ANTARES_NOTE="note: this is not actually antares's reactor. i just took some things they said about their tech in public, wanted to learn more about it, and asked codex to extrapolate in such a way I could learn about their tech stack and what types of engineering hurdles they face! so its all w a grain of salt";
export function antaresPage(path:string):AntaresPage|'index'{
 return /antares-reactor(?:\.html)?\/?$/.test(path)?'reactor':/antares-materials(?:\.html)?\/?$/.test(path)?'materials':/antares-accelerator(?:\.html)?\/?$/.test(path)?'accelerator':'index';
}
export function legacyAntaresDestination(hash:string){
 if(!hash)return null;
 const page=/material|transport|vacancy|atomic|thermal/.test(hash)?'materials':/accelerator/.test(hash)?'accelerator':'reactor';
 return `/antares-${page}.html${hash}`;
}
export function addAntaresHeading(title:string){
 document.querySelector('h1')!.textContent=title;
 if(antaresPage(location.pathname)==='index'){const note=document.createElement('p');note.className='project-note';note.textContent=ANTARES_NOTE;document.querySelector('.intro')!.append(note);}
 const nav=document.createElement('nav');nav.className='antares-pages';nav.setAttribute('aria-label','Antares subjects');
 nav.innerHTML='<a href="/antares.html">Antares overview</a><a href="/antares-reactor.html">Reactor</a><a href="/antares-materials.html">Materials</a><a href="/antares-accelerator.html">Accelerator</a>';
 for(const link of nav.querySelectorAll('a'))if(antaresPage(new URL(link.href).pathname)===antaresPage(location.pathname))link.setAttribute('aria-current','page');
 document.querySelector('.intro')!.after(nav);document.title=`${title} — Mass Spinner`;
}
/** Reuse the existing lessons and controls inside one connected three-panel workspace. */
export function mountAntaresWorkspace(page:AntaresPage){
 addAntaresHeading(page==='reactor'?'Antares reactor':page==='materials'?'Study heat transport in SiC':'Study how fields change a particle beam');
 const main=document.querySelector('main')!,workspace=document.createElement('div');workspace.className='study-workspace';
 const model=document.createElement('section'),plots=document.createElement('section'),reading=document.createElement('section');
 model.className='study-model';plots.className='study-plots';reading.className='study-reading';
 model.setAttribute('aria-label','Interactive 3D model');plots.setAttribute('aria-label','Equations and plots');reading.setAttribute('aria-label','Explanation and engineering choices');
 workspace.append(model,plots,reading);document.querySelector('.antares-pages')!.after(workspace);
 const move=(id:string,parent:HTMLElement)=>{const node=document.getElementById(id);if(node)parent.append(node);};
 if(page==='reactor'){
  move('reactor-foundations',model);const lesson=document.getElementById('component-lesson')!;
  const text=lesson.children[0] as HTMLElement;lesson.id='inactive-component-lesson';text.id='component-lesson';text.tabIndex=-1;reading.append(text);plots.append(lesson.children[0]);move('process-lesson-host',reading);
  reading.append(document.querySelector('.flow-lesson')!);
 }else if(page==='materials'){
  move('reactor-foundations',model);const chapter=document.createElement('article');chapter.className='chapter-reading';chapter.innerHTML='<h2>From atomic structure to heat transport</h2>'+readingParagraphs(MATERIALS_READING);reading.append(chapter);move('atomic-panel',reading);move('material-foundations',reading);
  const equations=document.createElement('div');equations.className='equation-reading';equations.innerHTML='<h2>Calculate conductivity from the record</h2>'+equationButton('transport','κ = |J| / |dT/dx|; J = P/(2A)')+'<p>Fourier’s law connects heat flux J to temperature gradient dT/dx. The periodic cell has two heat paths through cross section A.</p>'+equationButton('transport','P = ½(|dEhot/dt| + |dEcold/dt|)')+'<p>Fit the reservoir energy slopes for power P. Fit the interior temperature profile for the gradient. These plots use the selected transport record.</p>';
  plots.append(equations);move('transport-status',plots);const figures=document.createElement('div');figures.id='transport-figures';plots.append(figures);move('transport-parameters',figures);
  const plot=(id:string,title:string)=>{const heading=document.createElement('h3');heading.textContent=title;figures.append(heading);move(id,figures);document.getElementById(id)?.setAttribute('viewBox','-12 0 532 250');};
  plot('transport-profile','Temperature profile of the transport record');plot('transport-energy','Reservoir energy of the transport record');
  plots.append(Object.assign(document.createElement('div'),{innerHTML:equationButton('temperature','T = 2Ekin/(f kB)')}));
  const temperature=document.createElement('p');temperature.textContent='The atomic temperature plot uses T = 2Ekin/(f kB). Ekin is kinetic energy, f counts independent velocity components, and kB is Boltzmann’s constant. Atomic snapshots are a separate selected record, identified by their own controls.';plots.append(temperature);
  const atomicTitle=document.createElement('h3');atomicTitle.textContent='Temperature of the atomic snapshot record';plots.append(atomicTitle);move('atomic-plot',plots);
  move('vacancy-lesson',reading);move('transport-lesson',reading);move('thermal-host',reading);
  const h=reading.querySelector('#transport-lesson h2');if(h)h.textContent='Check whether the conductivity estimate is stable';
 }else{
  const section=document.getElementById('accelerator-foundations')!;model.append(section.querySelector('.canvas-wrap')!);move('accelerator-graphics-status',model);
  const lesson=section.querySelector('.lesson')!;reading.append(lesson.children[0]);plots.append(lesson.children[0]);reading.prepend(section);lesson.remove();
 }
 move('sources',reading);mountAntaresDerivations(document);
 // The source template also contains controls for the other subjects. They do not enter this workspace.
 const archive=document.createElement('div');archive.hidden=true;archive.id='inactive-subject-controls';
 for(const child of [...main.children])if(child!==workspace&&!child.matches('.intro,.antares-pages'))archive.append(child);
 main.append(archive);
 for(const [selector,id] of [['#vacancy-lesson details>p:first-of-type','vacancy'],['#thermal-tradeoff details>p:nth-of-type(-n+2)','thermal']] as const){for(const p of reading.querySelectorAll(selector)){const holder=document.createElement('div');holder.innerHTML=equationButton(id,p.textContent);p.replaceWith(holder);}}
 document.querySelectorAll('.eyebrow').forEach(node=>node.remove());
 document.querySelectorAll<HTMLAnchorElement>('a[href^="#"]').forEach(link=>{
  const target=link.hash;if(target&&!document.getElementById(target.slice(1)))link.href=legacyAntaresDestination(target)!;
 });
 if(page!=='accelerator')(document.querySelector('.view-links') as HTMLElement).hidden=true;
 document.defaultView!.requestAnimationFrame(()=>{const target=document.getElementById(location.hash.slice(1));if(target)target.scrollIntoView({block:'start'});else document.defaultView!.scrollTo(0,0);});
 return {model,plots,reading};
}
