import './antares.css';
import './antares-workspace.css';
import '../marathon/workspace.css';
import '../../platform/shell/tokens.css';
import '../../platform/shell/shell.css';
import '../../platform/controls/select-menu.css';
import {mountSelectMenus} from '../../platform/controls/select-menu.js';
import {mountAtomShell} from '../../platform/shell/shell.js';
const ANTARES_NOTE="An exploratory cutaway study built from Antares's public R1 descriptions to learn heat-pipe microreactor trade-offs, TRISO fuel coatings, and SiC materials engineering.";
function antaresPage(path:string):'reactor'|'materials'|'accelerator'|'index'{
 return /antares-reactor(?:\.html)?\/?$/.test(path)?'reactor':/antares-materials(?:\.html)?\/?$/.test(path)?'materials':/antares-accelerator(?:\.html)?\/?$/.test(path)?'accelerator':'index';
}
function legacyAntaresDestination(hash:string){
 if(!hash)return null;
 const target=/material|transport|vacancy|atomic|thermal/.test(hash)?'materials':/accelerator/.test(hash)?'accelerator':'reactor';
 return `/antares-${target}.html${hash}`;
}
function addAntaresHeading(title:string){
 document.querySelector('h1')!.textContent=title;
 document.querySelectorAll('.wip-note,.project-note').forEach(node=>node.remove());
 if(antaresPage(location.pathname)==='index'){const note=document.createElement('p');note.className='project-note';note.textContent=ANTARES_NOTE;document.querySelector('.intro')!.append(note);}
 const nav=document.createElement('nav');nav.className='antares-pages';nav.setAttribute('aria-label','Antares subjects');
 nav.innerHTML='<a href="/antares.html">Antares overview</a><a href="/antares-reactor.html">Reactor</a><a href="/antares-materials.html">Materials</a><a href="/antares-accelerator.html">Accelerator</a>';
 for(const link of nav.querySelectorAll('a'))if(antaresPage(new URL(link.href).pathname)===antaresPage(location.pathname))link.setAttribute('aria-current','page');
 document.querySelector('.intro')!.after(nav);document.title=`${title} · Atom Planetarium`;
}
const page=antaresPage(location.pathname);
let subjectTemplate:HTMLTemplateElement|null;
while((subjectTemplate=document.querySelector<HTMLTemplateElement>('template[data-subject]'))){
 if(subjectTemplate.dataset.subject!.split(' ').includes(page))subjectTemplate.replaceWith(subjectTemplate.content);else subjectTemplate.remove();
}
function mountShell(){
 const oldHeader=document.querySelector('body > header');
 const host=document.createElement('div');host.id='atom-shell';
 if(oldHeader)oldHeader.replaceWith(host);else document.body.prepend(host);
 mountAtomShell(host,{active:'antares'});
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
 const previews:Record<string,string>={
  reactor:'<img src="/renders/antares.png" alt="Illustrative Antares reactor assembly" width="1600" height="900" loading="lazy">',
  materials:`<svg viewBox="0 0 1600 900" width="1600" height="900" style="display:block;width:100%;height:auto" role="img" aria-label="TRISO fuel particle cutaway and SiC lattice"><rect width="1600" height="900" fill="#0a0b0d"/><g stroke-width="2" fill="none"><circle cx="520" cy="450" r="285" fill="#181b21" stroke="#343842"/><circle cx="520" cy="450" r="240" fill="#132520" stroke="#5fd6a0" stroke-width="4"/><circle cx="520" cy="450" r="192" fill="#181a1f" stroke="#74c2d4"/><circle cx="520" cy="450" r="145" fill="#231c15" stroke="#d99352"/><circle cx="520" cy="450" r="88" fill="#d99352" fill-opacity="0.28" stroke="#e8a969" stroke-width="3"/><path d="M520 450 L820 450 L820 150 A300 300 0 0 0 520 150 Z" fill="#0a0b0d" stroke="none"/></g><g stroke="#2a333c" stroke-width="2"><line x1="940" y1="240" x2="1420" y2="240"/><line x1="940" y1="380" x2="1420" y2="380"/><line x1="940" y1="520" x2="1420" y2="520"/><line x1="940" y1="660" x2="1420" y2="660"/><line x1="1020" y1="180" x2="1020" y2="720"/><line x1="1180" y1="180" x2="1180" y2="720"/><line x1="1340" y1="180" x2="1340" y2="720"/></g><g><circle cx="1020" cy="240" r="18" fill="#5fd6a0"/><circle cx="1180" cy="240" r="13" fill="#74c2d4"/><circle cx="1340" cy="240" r="18" fill="#5fd6a0"/><circle cx="1020" cy="380" r="13" fill="#74c2d4"/><circle cx="1180" cy="380" r="18" fill="#5fd6a0"/><circle cx="1340" cy="380" r="13" fill="#74c2d4"/><circle cx="1020" cy="520" r="18" fill="#5fd6a0"/><circle cx="1180" cy="520" r="13" fill="#d99352" fill-opacity="0.25" stroke="#d99352" stroke-width="3" stroke-dasharray="6 5"/><circle cx="1340" cy="520" r="18" fill="#5fd6a0"/><circle cx="1020" cy="660" r="13" fill="#74c2d4"/><circle cx="1180" cy="660" r="18" fill="#5fd6a0"/><circle cx="1340" cy="660" r="13" fill="#74c2d4"/></g><g fill="#9da2ab" font-size="26"><text x="520" y="805" text-anchor="middle">TRISO COATED KERNEL · SiC LAYER</text><text x="1180" y="805" text-anchor="middle">3C-SiC LATTICE · VACANCY TRANSPORT</text></g></svg>`,
  accelerator:`<svg viewBox="0 0 1600 900" width="1600" height="900" style="display:block;width:100%;height:auto" role="img" aria-label="Quadrupole doublet and paraxial beam envelope"><rect width="1600" height="900" fill="#0a0b0d"/><line x1="110" y1="450" x2="1490" y2="450" stroke="#2c333d" stroke-width="2" stroke-dasharray="10 10"/><g fill="#162226" stroke="#5fd6a0" stroke-width="3"><rect x="440" y="210" width="140" height="110" rx="8"/><rect x="440" y="580" width="140" height="110" rx="8"/></g><g fill="#221b14" stroke="#d99352" stroke-width="3"><rect x="860" y="210" width="140" height="110" rx="8"/><rect x="860" y="580" width="140" height="110" rx="8"/></g><path d="M120 405 C300 375,420 340,510 345 C650 352,770 400,930 415 C1120 432,1300 412,1480 398" fill="none" stroke="#5fd6a0" stroke-width="5"/><path d="M120 495 C300 525,420 560,510 555 C650 548,770 500,930 485 C1120 468,1300 488,1480 502" fill="none" stroke="#5fd6a0" stroke-width="5"/><path d="M120 430 C300 418,420 405,510 422 C650 448,770 365,930 355 C1120 346,1300 402,1480 422" fill="none" stroke="#74c2d4" stroke-width="4" stroke-dasharray="12 8"/><path d="M120 470 C300 482,420 495,510 478 C650 452,770 535,930 545 C1120 554,1300 498,1480 478" fill="none" stroke="#74c2d4" stroke-width="4" stroke-dasharray="12 8"/><g fill="#9da2ab" font-size="26"><text x="510" y="182" text-anchor="middle" fill="#5fd6a0">QF</text><text x="930" y="182" text-anchor="middle" fill="#d99352">QD</text><text x="800" y="805" text-anchor="middle">QUADRUPOLE DOUBLET · PARAXIAL ENVELOPE</text></g></svg>`,
 };
 cards.innerHTML=[
  ['reactor','Reactor','Inspect the core, heat pipes, heat exchanger, and power equipment. Follow heat from fuel through structure and heat pipes to conversion and rejection.'],
  ['materials','Materials','Inspect TRISO layers and recorded SiC atoms. Calculate conductivity from reservoir energy and temperature gradients. Test the limits of each record.'],
  ['accelerator','Accelerator','Transport a proton distribution through quadrupoles and drifts. Compare calculated trajectories, beam envelopes, emittance, and aperture losses.'],
 ].map(([id,title,text])=>`<article><a class="canvas-wrap preview-link" href="/antares-${id}.html" aria-label="Open the ${id} lesson">${previews[id]}</a><h2><a href="/antares-${id}.html">${title}</a></h2><p>${text}</p></article>`).join('');main.append(cards);
}
