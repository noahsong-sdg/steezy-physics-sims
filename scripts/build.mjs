import { transpileModule, ScriptTarget, ModuleKind } from 'typescript';
import { createRequire } from 'node:module';
import { dirname, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
import { copyFileSync, cpSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { qualificationPage } from './qualification-page.mjs';
import { startPage } from './start-page.mjs';
import { documentationPage, studiesPage } from './documentation-page.mjs';
import { understandingPage } from './understanding-page.mjs';
import { tsImport } from 'tsx/esm/api';
const { numberedTutorials } = /** @type {typeof import('../src/guide-topics.js')} */ (
  await tsImport('../src/guide-topics.ts', import.meta.url)
);
import { equilibriumPage } from './equilibrium-page.mjs';
import { withEquationDerivations } from './equation-links.mjs';
import { pinReleaseLinks, releaseSourceBase } from './release-links.mjs';
const source = spawnSync('git', ['rev-parse', '--verify', 'HEAD'], { encoding: 'utf8' });
if (source.status !== 0) throw new Error('Cannot identify the producing release revision.');
const revision = source.stdout.trim();
releaseSourceBase(revision);
const require = createRequire(import.meta.url);
const vite = dirname(require.resolve('vite/package.json'));
const build = spawnSync(process.execPath, [resolve(vite, 'bin/vite.js'), 'build'], {
  stdio: 'inherit',
});
if (build.status === 0) {
  for (const subject of ['reactor', 'materials', 'accelerator'])
    copyFileSync('release/antares.html', `release/antares-${subject}.html`);
  copyFileSync(
    'output/gltf-trial/centrifuge-assembly.glb',
    'release/models/centrifuge-assembly.glb',
  );
  copyFileSync('output/gltf-trial/report.json', 'release/asset-qualification.json');
  writeFileSync(
    'release/equilibrium.html',
    equilibriumPage(readFileSync('docs/EQUILIBRIUM-COMPOSITION.md', 'utf8')),
  );
  writeFileSync('release/start.html', startPage());
  writeFileSync('release/learn.html', documentationPage());
  writeFileSync('release/studies.html', studiesPage());
  writeFileSync(
    'release/guide.html',
    understandingPage(readFileSync('docs/UNDERSTANDING-MASS-SPINNER-02.md', 'utf8'), revision),
  );
  for (const tutorial of numberedTutorials)
    writeFileSync(
      `release/tutorial-${tutorial.number}.html`,
      understandingPage(
        readFileSync(`docs/UNDERSTANDING-MASS-SPINNER-${tutorial.number}.md`, 'utf8'),
        revision,
        tutorial,
      ),
    );
  const { tutorialPractice } = await tsImport('../src/marathon-course.ts', import.meta.url);
  const practiceEntry = readFileSync('release/marathon-course.html', 'utf8');
  const practiceAssets = [
    ...practiceEntry.matchAll(
      /<script[^>]*type="module"[^>]*src="[^"]+"[^>]*><\/script>|<link[^>]*rel="stylesheet"[^>]*>/g,
    ),
  ]
    .map((m) => m[0])
    .join('');
  if (!practiceAssets.includes('<script')) throw new Error('Missing tutorial practice bundle.');
  for (const topic of tutorialPractice) {
    const path = 'release' + topic.path;
    let page = readFileSync(path, 'utf8');
    page = page.replace('</head>', practiceAssets + '</head>');
    page = page.replace(
      '</ol></nav>',
      '<li><a href="#practice"><span aria-hidden="true">✓</span>Practice and evidence</a></li></ol></nav>',
    );
    page = page.replace(
      '</main>',
      `<section id="practice" class="tutorial-practice" data-tutorial-practice="${topic.path}"></section></main>`,
    );
    writeFileSync(path, page);
  }
  writeFileSync(
    'release/how-it-works.html',
    pinReleaseLinks(
      withEquationDerivations(readFileSync('web-assets/how-it-works.html', 'utf8')),
      revision,
    ),
  );
  for (const name of [
    'machine-navigation',
    'guide-reader',
    'project-learning',
    'guide-views',
    'guide-sample',
    'guide-force',
    'guide-density',
    'guide-plant',
    'marathon-practice',
    'equation-dialog',
    'equation-plots',
    'fuel-equilibrium',
    'fuel-centrifuge',
    'array-shape',
  ])
    writeFileSync(
      `release/${name}.js`,
      transpileModule(readFileSync(`src/${name}.ts`, 'utf8'), {
        fileName: `${name}.ts`,
        compilerOptions: { target: ScriptTarget.ES2022, module: ModuleKind.ESNext },
      }).outputText,
    );
  copyFileSync('src/machine-navigation.css', 'release/machine-navigation.css');
  const katexDist = resolve(dirname(require.resolve('katex/package.json')), 'dist');
  mkdirSync('release/guide-katex', { recursive: true });
  copyFileSync(resolve(katexDist, 'katex.min.css'), 'release/guide-katex/katex.min.css');
  cpSync(resolve(katexDist, 'fonts'), 'release/guide-katex/fonts', { recursive: true });
  writeFileSync(
    'release/qualification.html',
    qualificationPage(readFileSync('docs/PUBLIC-DATA-QUALIFICATION.md', 'utf8'), revision),
  );
  copyFileSync(
    'scientific/public-data-campaign/results/comparison.png',
    'release/qualification-comparison.png',
  );
}
process.exit(build.status ?? 1);
