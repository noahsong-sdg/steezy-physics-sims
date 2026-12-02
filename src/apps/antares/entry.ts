import './antares.css';
import './antares-workspace.css';
import '../../ui/shell/tokens.css';
import '../../ui/shell/shell.css';
import '../../ui/controls/select-menu.css';
import {mountSelectMenus} from '../../ui/controls/select-menu.js';
import {mountAtomShell, DEFAULT_SCOPES} from '../../ui/shell/shell.js';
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
  ['reactor','Reactor','Inspect the core, heat pipes, heat exchanger, and power equipment. Follow heat from fuel through structure and heat pipes to conversion and rejection.'],
  ['materials','Materials','Inspect TRISO layers and recorded SiC atoms. Calculate conductivity from reservoir energy and temperature gradients. Test the limits of each record.'],
  ['accelerator','Accelerator','Compare charged and neutral particles in a static magnetic-field schematic.'],
 ].map(([id,title,text])=>`<article><a class="canvas-wrap preview-link" href="/antares-${id}.html" aria-label="Open the ${id} lesson"><img src="/renders/antares.png" alt="Illustrative Antares reactor assembly" width="1600" height="900" loading="lazy"></a><h2><a href="/antares-${id}.html">${title}</a></h2><p>${text}</p></article>`).join('');main.append(cards);
}
