import {Marked} from 'marked';
import {escape,readerTable} from '../../../../platform/readers/markdown.mjs';
import {staticEquationMarkup} from './equation-links.mjs';
import {guideContents} from './guide-contents.mjs';
import {tsImport} from 'tsx/esm/api';
const {numberedTutorials}=/** @type {typeof import('../lesson-catalog.js')} */(await tsImport('../lesson-catalog.ts',import.meta.url));
const {PROJECT_ROUTES}=/** @type {typeof import('../project-learning.ts')} */(await tsImport('../project-learning.ts',import.meta.url));
/** @param {string} title @param {string} body @param {readonly (readonly [string,string])[]} chapters @param {boolean} [library] @param {boolean} [math] */
function page(title,body,chapters,library=false,math=false){
 return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escape(title)} · Atom Planetarium</title><link rel="stylesheet" href="/fonts.css"><link rel="stylesheet" href="/src/platform/shell/tokens.css"><link rel="stylesheet" href="/src/platform/shell/shell.css"><link rel="stylesheet" href="/guide.css">${library?'<link rel="stylesheet" href="/documentation.css">':''}${math?'<link rel="stylesheet" href="/katex/katex.min.css"><link rel="stylesheet" href="/equation-plots.css">':''}<script type="module" src="/src/studies/marathon/course/guide-reader.ts"></script></head><body class="walkthrough${library?' documentation-library':''}"><header><a class="brand" href="/" target="_top">atom planetarium</a><a href="/marathon.html" target="_top" data-guide-simulator>Simulator ↗</a><a href="/learn.html">Docs & tutorials</a></header><main><h1>${escape(title)}</h1><p id="reader-status" role="status" aria-live="polite"></p>${library?'':guideContents(chapters)}${body}</main><footer><a href="/learn.html">Docs & tutorials</a>${library?' · <a href="/studies.html">Supporting studies and research</a>':''}</footer></body></html>`;
}
const marathonGuides=[
 ['/plasma-modeling.html','Plasma modeling','Choose a plasma model from the forces, collisions, and length scales that govern the device.'],
 ['/how-it-works.html','Methods and equations','What the centrifuge solver computes, how the balances close, and where the model applies.'],
 ['/guide.html#views','Controls and plots','How to navigate the 3D centrifuge workspace, playback bar, and diagnostic plots.'],
 ['/qualification.html','Verification and accuracy','Compare numerical convergence checks against experimental references.'],
];
const {STUDY_CATALOG}=/** @type {typeof import('../../../../platform/shell/catalog.js')} */(await tsImport('../../../../platform/shell/catalog.ts',import.meta.url));
const models=STUDY_CATALOG.map(study=>({...study.documentation,href:study.href,image:study.image,imageWidth:study.imageWidth,imageHeight:study.imageHeight,modality:study.modality,question:study.question}));
/** Build the documentation library without loading a simulation. @returns {string} */
export function documentationPage(){
 const studies=`<section aria-labelledby="models"><h2 id="models">Atom Planetarium Studies</h2><div class="model-library">${models.map(model=>`<article><a class="model-preview" href="${escape(model.href)}" target="_top"><img src="${escape(model.image)}" alt="" width="${model.imageWidth}" height="${model.imageHeight}" decoding="async"></a><h3><a href="${escape(model.href)}" target="_top">${escape(model.title)}</a></h3><p>${escape(model.question)}</p><nav aria-label="${escape(model.title)} reading">${model.reading.map(([href,label])=>`<a href="${escape(href)}">${escape(label)}</a>`).join('')}</nav></article>`).join('')}</div></section>`;
 const docs=`<section aria-labelledby="documentation"><h2 id="documentation">Marathon Plasma Centrifuge Guides</h2><div class="documentation-links">${marathonGuides.map(([href,title,text])=>`<a href="${href}"><h3>${title}</h3><p>${text}</p></a>`).join('')}</div></section>`;
 return page('Docs & tutorials',studies+docs,[],true);
}
/** Preserve specialist routes and exercises outside the main library. @returns {string} */
export function studiesPage(){
 const references=`<section><h2 id="references">Active instruments</h2><dl>${models.map(model=>`<dt><a href="${escape(model.href)}" target="_top">${model.title}</a></dt><dd>${model.text}<ul>${model.reading.map(([href,label])=>`<li><a href="${href}">Reading: ${label}</a></li>`).join('')}</ul></dd>`).join('')}</dl></section>`;
 const tutorials=`<section><h2 id="tutorials">Additional reading</h2><ul>${numberedTutorials.map(t=>`<li><a href="${t.path}">Tutorial ${Number(t.number)} · ${escape(t.title)}</a></li>`).join('')}<li><a href="/tutorial-05.html#chronology">Fusion fuel account</a></li><li><a href="/equilibrium.html">Equilibrium composition and collection</a></li></ul></section>`;
 const routes=`<section id="project-route"><h2>Study and assessment tasks</h2><p>Use these tasks for a deeper study after the machine tutorial.</p><table><caption>Study tasks</caption><thead><tr><th scope="col">Study and prerequisite</th><th scope="col">First task</th><th scope="col">Final task</th></tr></thead><tbody>${PROJECT_ROUTES.map(item=>`<tr><th scope="row"><a href="${item.lesson}" target="_top">${escape(item.name)}</a><p>${escape(item.prerequisite)}</p><a href="${item.simulator}" target="_top">Open the model</a></th><td>${escape(item.first)}</td><td>${escape(item.exit)}</td></tr>`).join('')}</tbody></table></section>`;
 const practice='<section id="project-practice" aria-label="Model choice and engineering decision practice"><h2>Model choice practice</h2><p>Enable JavaScript for interactive practice.</p></section>';
 return page('Supporting studies and research',references+tutorials+routes+practice,[['references','Reference models and research'],['tutorials','Additional reading'],['project-route','Study tasks'],['project-practice','Model choice practice']]);
}

/** Render the plasma modeling reference in the shared documentation reader. @param {string} markdown */
export function plasmaModelingPage(markdown){
 /** @type {[string,string][]} */
 const chapters=[];
 const ids=new Map();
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
  table:readerTable,
  code({lang,text}){return lang==='math-static'?staticEquationMarkup(text):false;},
  link({href,tokens}){
   if(!/^https?:\/\//.test(href))return false;
   return `<a href="${escape(href)}" target="_blank" rel="noopener">${this.parser.parseInline(tokens)}</a>`;
  },
 }});
 const body=parser.parse(markdown,{async:false});
 return page('Plasma modeling',body,chapters,false,true);
}
