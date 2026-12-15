import './antares.css';
import './antares-workspace.css';
import '../marathon/workspace.css';
import '../../platform/shell/tokens.css';
import '../../platform/shell/shell.css';
import '../../platform/controls/select-menu.css';
import {mountSelectMenus} from '../../platform/controls/select-menu.js';
import {mountAtomShell} from '../../platform/shell/shell.js';
import {antaresPage,legacyAntaresDestination,addAntaresHeading} from './antares-workspace.js';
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
 cards.innerHTML=[
  ['reactor','Reactor','Inspect the core, heat pipes, heat exchanger, and power equipment. Follow heat from fuel through structure and heat pipes to conversion and rejection.'],
  ['materials','Materials','Inspect TRISO layers and recorded SiC atoms. Calculate conductivity from reservoir energy and temperature gradients. Test the limits of each record.'],
  ['accelerator','Accelerator','Transport a proton distribution through quadrupoles and drifts. Compare calculated trajectories, beam envelopes, emittance, and aperture losses.'],
 ].map(([id,title,text])=>`<article><a class="canvas-wrap preview-link" href="/antares-${id}.html" aria-label="Open the ${id} lesson"><img src="/renders/${id==='reactor'?'antares.png':`antares-${id}.svg`}" alt="${title==='Materials'?'TRISO fuel particle cutaway and SiC lattice':title==='Accelerator'?'Quadrupole doublet and paraxial beam envelope':'Illustrative Antares reactor assembly'}" width="1600" height="900" loading="lazy"></a><h2><a href="/antares-${id}.html">${title}</a></h2><p>${text}</p></article>`).join('');main.append(cards);
}
