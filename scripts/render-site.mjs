import {resolve} from 'node:path';
import {mkdirSync,readFileSync,writeFileSync,rmSync,copyFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {qualificationPage} from './qualification-page.mjs';
import {startPage} from './start-page.mjs';
import {documentationPage,studiesPage,plasmaModelingPage} from './documentation-page.mjs';
import {understandingPage} from './understanding-page.mjs';
import {tsImport} from 'tsx/esm/api';
const {numberedTutorials}=/** @type {typeof import('../src/apps/marathon/course/guide-topics.js')} */(await tsImport('../src/apps/marathon/course/guide-topics.ts',import.meta.url));
import {equilibriumPage} from './equilibrium-page.mjs';
import {withEquationDerivations} from './equation-links.mjs';
import {pinReleaseLinks,releaseSourceBase} from './release-links.mjs';
/** Render all delivered pages before Vite; directory is disposable. @param {string} [directory] */
export async function renderSite(directory='.site'){
const source=spawnSync('git',['rev-parse','--verify','HEAD'],{encoding:'utf8'});
if(source.status!==0)throw new Error('Cannot identify the producing release revision.');
const revision=source.stdout.trim();
releaseSourceBase(revision);

rmSync(directory,{recursive:true,force:true});
mkdirSync(directory);
const pages=new Map();
for(const name of ['index','why','marathon','marathon-course','smes','xlight','antares'])pages.set(name,readFileSync(`${name}.html`,'utf8'));
for(const subject of ['reactor','materials','accelerator'])pages.set(`antares-${subject}`,readFileSync('antares.html','utf8'));
pages.set('equilibrium',equilibriumPage(readFileSync('docs/EQUILIBRIUM-COMPOSITION.md','utf8')));
pages.set('start',startPage());
pages.set('learn',documentationPage());
pages.set('plasma-modeling',plasmaModelingPage(readFileSync('docs/PLASMA-MODELING.md','utf8')));
pages.set('studies',studiesPage());
pages.set('guide',understandingPage(readFileSync('docs/UNDERSTANDING-MASS-SPINNER-02.md','utf8'),revision));
for(const tutorial of numberedTutorials)pages.set(`tutorial-${tutorial.number}`,understandingPage(readFileSync(`docs/UNDERSTANDING-MASS-SPINNER-${tutorial.number}.md`,'utf8'),revision,tutorial));
const {tutorialPractice}=await tsImport('../src/apps/marathon/course/marathon-course.ts',import.meta.url);
for(const topic of tutorialPractice){
 const name=topic.path.slice(1,-5);
 const page=pages.get(name);
 if(!page)throw new Error(`Missing tutorial page: ${topic.path}`);
 pages.set(name,page.replace('</head>','<script type="module" src="/src/apps/marathon/course/marathon-course-entry.ts"></script></head>')
  .replace('</ol></nav>','<li><a href="#practice"><span aria-hidden="true">✓</span>Practice and evidence</a></li></ol></nav>')
  .replace('</main>',`<section id="practice" class="tutorial-practice" data-tutorial-practice="${topic.path}"></section></main>`));
}
pages.set('how-it-works',pinReleaseLinks(withEquationDerivations(readFileSync('scripts/how-it-works.html','utf8')),revision));
pages.set('qualification',qualificationPage(readFileSync('docs/PUBLIC-DATA-QUALIFICATION.md','utf8'),revision));
copyFileSync('web-assets/qualification-comparison.png',`${directory}/qualification-comparison.png`);
for(const [name,page]of pages)writeFileSync(`${directory}/${name}.html`,page);
console.log(`Rendered ${pages.size} Vite HTML inputs.`);
return [...pages.keys()].map(name=>`${name}.html`);
}
if(process.argv[1]&&resolve(process.argv[1])===resolve(import.meta.filename))await renderSite();
