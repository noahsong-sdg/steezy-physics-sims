import {resolve} from 'node:path';
import {mkdirSync,readFileSync,writeFileSync,rmSync,copyFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {qualificationPage} from '../src/studies/marathon/course/readers/qualification-page.mjs';
import {startPage} from '../src/studies/marathon/course/readers/start-page.mjs';
import {documentationPage,studiesPage,plasmaModelingPage} from '../src/studies/marathon/course/readers/documentation-page.mjs';
import {understandingPage} from '../src/studies/marathon/course/readers/understanding-page.mjs';
import {tsImport} from 'tsx/esm/api';
const {STUDY_CATALOG,TEMPLATE_ROUTES}=/** @type {typeof import('../src/platform/shell/catalog.js')} */(await tsImport('../src/platform/shell/catalog.ts',import.meta.url));
const {lessonReaders}=/** @type {typeof import('../src/studies/marathon/course/lesson-catalog.js')} */(await tsImport('../src/studies/marathon/course/lesson-catalog.ts',import.meta.url));
const {checkPublicStudies}=await tsImport('./public-study.ts',import.meta.url);
import {equilibriumPage} from '../src/studies/marathon/course/readers/equilibrium-page.mjs';
import {escape} from '../src/platform/readers/markdown.mjs';
import {withEquationDerivations} from '../src/studies/marathon/course/readers/equation-links.mjs';
import {pinReleaseLinks,releaseSourceBase} from './release-links.mjs';

/** Collection cards and header links consume the same declared studies. */
export function collectionCards(){
 return STUDY_CATALOG.map((study,index)=>`      <li class="gallery-panel" data-study="${study.id}">
        <a href="${escape(study.href)}">
          <img src="${escape(study.image)}" alt="" width="${study.imageWidth}" height="${study.imageHeight}" decoding="async"${index===0?' fetchpriority="high"':''} />
          <span class="gallery-copy">
            <span class="gallery-modality">${escape(study.modality)}</span>
            <span class="gallery-name">${escape(study.collectionLabel)}</span>
            <span class="gallery-question">${escape(study.question)}</span>
          </span>
        </a>
      </li>`).join('\n');
}

const COLLECTION_HEADER=`    <header class="gallery-header">
      <h1 class="gallery-heading">Atlas of Working Physics</h1>
      <p class="gallery-subtitle">Five interactive engineering studies tracing how electromagnetic fields, materials, and thermal limits govern real machines.</p>
    </header>`;

/** @param {string} revision */
function pageRenderers(revision){
 /** @type {Map<string,()=>string>} */
 const pages=new Map(TEMPLATE_ROUTES.map(route=>[route.name,()=>readFileSync(route.source,'utf8')]));
 pages.set('index',()=>{
  const template=readFileSync('src/studies/gallery/page.html','utf8');
  if(template.split('<!-- study-cards -->').length!==2)throw new Error('Collection template must contain exactly one study-cards slot.');
  return template
   .replace('    <h1 class="gallery-title">atom planetarium · collection</h1>',COLLECTION_HEADER)
   .replace('<!-- study-cards -->',collectionCards().trimStart());
 });
 pages.set('equilibrium',()=>equilibriumPage(readFileSync('docs/EQUILIBRIUM-COMPOSITION.md','utf8')));
 pages.set('start',()=>startPage());
 pages.set('learn',()=>documentationPage());
 pages.set('plasma-modeling',()=>plasmaModelingPage(readFileSync('docs/PLASMA-MODELING.md','utf8')));
 pages.set('studies',()=>studiesPage());
 for(const reader of lessonReaders){
  const source=reader.markdownSource;
  if(source)pages.set(reader.path.slice(1,-5),()=>understandingPage(readFileSync(source,'utf8'),revision,reader.number==='02'?undefined:reader));
 }
 pages.set('how-it-works',()=>pinReleaseLinks(withEquationDerivations(readFileSync('src/studies/marathon/course/readers/how-it-works.html','utf8')),revision));
 pages.set('qualification',()=>qualificationPage(readFileSync('docs/PUBLIC-DATA-QUALIFICATION.md','utf8'),revision));
 return pages;
}

/** The build and release checker use the actual renderer inventory. */
export function siteRouteNames(){return [...pageRenderers('').keys()].map(name=>`${name}.html`);}

/** Render all delivered pages before Vite; directory is disposable. @param {string} [directory] */
export async function renderSite(directory='.site'){
 // Both development and production admit study bytes before replacing generated pages.
 checkPublicStudies(process.cwd());
 const source=spawnSync('git',['rev-parse','--verify','HEAD'],{encoding:'utf8'});
 if(source.status!==0)throw new Error('Cannot identify the producing release revision.');
 const revision=source.stdout.trim();
 releaseSourceBase(revision);
 const pages=new Map([...pageRenderers(revision)].map(([name,render])=>[name,render()]));
 for(const reader of lessonReaders){
  const name=reader.path.slice(1,-5);
  const page=pages.get(name);
  if(!page)throw new Error(`Missing tutorial page: ${reader.path}`);
  pages.set(name,page.replace('</head>','<script type="module" src="/src/studies/marathon/course/marathon-course-entry.ts"></script></head>')
   .replace('</ol></nav>','<li><a href="#practice"><span aria-hidden="true">✓</span>Practice and evidence</a></li></ol></nav>')
   .replace('</main>',`<section id="practice" class="tutorial-practice" data-tutorial-practice="${reader.path}"></section></main>`));
 }
 rmSync(directory,{recursive:true,force:true});
 mkdirSync(directory,{recursive:true});
 copyFileSync('web-assets/qualification-comparison.png',`${directory}/qualification-comparison.png`);
 for(const [name,page]of pages)writeFileSync(`${directory}/${name}.html`,page);
 console.log(`Rendered ${pages.size} Vite HTML inputs.`);
 return siteRouteNames();
}
if(process.argv[1]&&resolve(process.argv[1])===resolve(import.meta.filename))await renderSite();
