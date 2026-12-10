import {Marked,Renderer} from 'marked';
import {staticEquationMarkup} from './equation-links.mjs';
import {guideContents} from './guide-contents.mjs';
import {tsImport} from 'tsx/esm/api';
const {numberedTutorials}=/** @type {typeof import('../src/apps/marathon/course/guide-topics.js')} */(await tsImport('../src/apps/marathon/course/guide-topics.ts',import.meta.url));
const {PROJECT_ROUTES}=/** @type {typeof import('../src/apps/marathon/course/project-learning.ts')} */(await tsImport('../src/apps/marathon/course/project-learning.ts',import.meta.url));
/** @param {string} value */
const escape=value=>value.replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;').replaceAll('>','&gt;');
/** @param {string} title @param {string} body @param {readonly (readonly [string,string])[]} chapters @param {boolean} [library] @param {boolean} [math] */
function page(title,body,chapters,library=false,math=false){
 return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escape(title)} · Atom Planetarium</title><link rel="stylesheet" href="/fonts.css"><link rel="stylesheet" href="/src/ui/shell/tokens.css"><link rel="stylesheet" href="/src/ui/shell/shell.css"><link rel="stylesheet" href="/guide.css">${library?'<link rel="stylesheet" href="/documentation.css">':''}${math?'<link rel="stylesheet" href="/katex/katex.min.css"><link rel="stylesheet" href="/equation-plots.css">':''}<script type="module" src="/src/apps/marathon/course/guide-reader.ts"></script></head><body class="walkthrough${library?' documentation-library':''}"><header><a class="brand" href="/" target="_top">atom planetarium</a><a href="/marathon.html" target="_top" data-guide-simulator>Simulator ↗</a><a href="/learn.html">Docs & tutorials</a></header><main><h1>${escape(title)}</h1><p id="reader-status" role="status" aria-live="polite"></p>${library?'':guideContents(chapters)}${body}</main><footer><a href="/learn.html">Docs & tutorials</a>${library?' · <a href="/studies.html">Supporting studies and research</a>':''}</footer></body></html>`;
}
const generalDocs=[
 ['/plasma-modeling.html','Plasma modeling','Choose a model from the forces, collisions, and scales that matter.'],
 ['/how-it-works.html','Methods and assumptions','What the simulations calculate, and where their assumptions apply.'],
 ['/guide.html#views','Controls and plots','How to use the workspace and read its outputs.'],
 ['/qualification.html','Evidence and accuracy','Compare numerical checks with experimental evidence.'],
];
const models=[
 {title:'Marathon Centrifuge',href:'/marathon.html',image:'/renders/centrifuge.webp',alt:'Cutaway render of a cylindrical centrifuge with external coils.',text:'Follow electrical drive, plasma rotation, and isotope separation.',reading:[['/plasma-modeling.html','Plasma modeling'],['/start.html','Start the tutorial'],['/guide.html','Rotation and separation'],['/tutorial-03.html','Heat and energy'],['/tutorial-04.html','Collection']]},
 {title:'Marathon Beam Target',href:'/marathon.html?machine=source',image:'/renders/beam-target.webp',alt:'Render of a beam source, acceleration electrodes, and cooled target.',text:'Follow the ion beam to its target. Compare neutron output and target heating.',reading:[['/tutorial-07.html','Start the tutorial']]},
 {title:'SMES Storage',href:'/smes.html',image:'/smes/hero_top.jpg',alt:'Toroidal superconducting magnetic energy storage assembly.',text:'Explore magnetic energy storage, coil mechanics, and quench dynamics.',reading:[['/smes.html','3D workbench'],['/smes.html#gallery','Magnet designs gallery'],['/smes.html#win-1','Economic possibilities'],['/smes.html#course','SMES course'],['/smes.html#reference','Reference & case studies']]},
 {title:'xLight EUV FEL',href:'/xlight.html',image:'/renders/xlight.svg',alt:'2-pass superconducting Energy-Recovery-Linac EUV Free-Electron Laser and cryo-Si optical switchyard.',text:'Compare a central CW superconducting ERL EUV-FEL against standalone Sn-LPP sources across FEL gain, cryogenics, cryo-Si mirrors, and 15-year fab TCO.',reading:[['/xlight.html#explorer','Fab TCO & SPOF explorer'],['/xlight.html#optics','ERL architecture & cryo-Si mirrors'],['/xlight.html#sweep','Canonical scanner sweeps'],['/xlight.html#scope','Scope, equations & verification (X1–X8)']]},
 {title:'Antares',href:'/antares.html',image:'/renders/antares.png',alt:'Render of the illustrative reactor assembly used in the Antares study.',text:'Study reactor physics, materials, and accelerator engineering.',reading:[['/antares-reactor.html','Reactor'],['/antares-materials.html','Materials'],['/antares-accelerator.html','Accelerator']]},
];
/** Build the documentation library without loading a simulation. @returns {string} */
export function documentationPage(){
 const docs=`<section aria-labelledby="documentation"><h2 id="documentation">General documentation</h2><div class="documentation-links">${generalDocs.map(([href,title,text])=>`<a href="${href}"><h3>${title}</h3><p>${text}</p></a>`).join('')}</div></section>`;
 const gallery=`<section aria-labelledby="models"><h2 id="models">Choose a task</h2><ul>${models.map(model=>`<li><strong>${model.title}</strong>: ${model.reading.map(([href,label])=>`<a href="${href}">${label}</a>`).join(' · ')}</li>`).join('')}</ul></section>`;
 return page('Docs & tutorials',docs+gallery,[],true);
}
/** Preserve specialist routes and exercises outside the main library. @returns {string} */
export function studiesPage(){
 const references=`<section><h2 id="references">Active instruments</h2><dl>${models.map(model=>`<dt><a href="${escape(model.href)}" target="_top">${model.title}</a></dt><dd>${model.text}<ul>${model.reading.map(([href,label])=>`<li><a href="${href}">Reading: ${label}</a></li>`).join('')}</ul></dd>`).join('')}</dl></section>`;
 const tutorials=`<section><h2 id="tutorials">Additional reading</h2><ul>${numberedTutorials.map(t=>`<li><a href="/tutorial-${t.number}.html">Tutorial ${Number(t.number)} · ${escape(t.title)}</a></li>`).join('')}<li><a href="/tutorial-05.html#chronology">Fusion fuel account</a></li><li><a href="/equilibrium.html">Equilibrium composition and collection</a></li></ul></section>`;
 const routes=`<section id="project-route"><h2>Study and assessment tasks</h2><p>Use these tasks for a deeper study after the machine tutorial.</p><table><caption>Study tasks</caption><thead><tr><th scope="col">Study and prerequisite</th><th scope="col">First task</th><th scope="col">Final task</th></tr></thead><tbody>${PROJECT_ROUTES.map(item=>`<tr><th scope="row"><a href="${item.lesson}" target="_top">${escape(item.name)}</a><p>${escape(item.prerequisite)}</p><a href="${item.simulator}" target="_top">Open the model</a></th><td>${escape(item.first)}</td><td>${escape(item.exit)}</td></tr>`).join('')}</tbody></table></section>`;
 const practice='<section id="project-practice" aria-label="Model choice and engineering decision practice"><h2>Model choice practice</h2><p>Enable JavaScript for interactive practice.</p></section>';
 return page('Supporting studies and research',references+tutorials+routes+practice,[['references','Reference models and research'],['tutorials','Additional reading'],['project-route','Study tasks'],['project-practice','Model choice practice']]);
}

/** Render the plasma modeling reference in the shared documentation reader. @param {string} markdown */
export function plasmaModelingPage(markdown){
 /** @type {[string,string][]} */
 const chapters=[];
 const ids=new Map();
 const baseRenderer=new Renderer();
 const parser=new Marked({renderer:{
  heading({tokens,depth}){
   if(depth===1)return '';
   const label=tokens.map(token=>token.raw).join('');
   if(depth!==2&&depth!==3)return false;
   const slug=label.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
   const count=(ids.get(slug)??0)+1;ids.set(slug,count);
   const id=count===1?slug:`${slug}-${count}`;
   if(depth===2)chapters.push([id,label]);
   return `<h${depth} id="${id}">${this.parser.parseInline(tokens)}</h${depth}>`;
  },
  table(token){return baseRenderer.table.call(this,token).replace('<table>','<table tabindex="0" aria-label="Comparison table. If necessary, scroll horizontally.">');},
  code({lang,text}){return lang==='math-static'?staticEquationMarkup(text):false;},
  link({href,tokens}){
   if(!/^https?:\/\//.test(href))return false;
   return `<a href="${escape(href)}" target="_blank" rel="noopener">${this.parser.parseInline(tokens)}</a>`;
  },
 }});
 const body=parser.parse(markdown,{async:false});
 return page('Plasma modeling',body,chapters,false,true);
}
