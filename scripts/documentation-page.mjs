import { guideContents } from './guide-contents.mjs';
import { tsImport } from 'tsx/esm/api';
const { numberedTutorials } = /** @type {typeof import('../src/guide-topics.js')} */ (
  await tsImport('../src/guide-topics.ts', import.meta.url)
);
const { PROJECT_ROUTES } = /** @type {typeof import('../src/project-learning.ts')} */ (
  await tsImport('../src/project-learning.ts', import.meta.url)
);
/** @param {string} value */
const escape = (value) =>
  value
    .replaceAll('&', '&amp;')
    .replaceAll('"', '&quot;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');
/** @param {string} title @param {string} body @param {readonly (readonly [string,string])[]} chapters @param {boolean} [library] */
function page(title, body, chapters, library = false) {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escape(title)} · Mass Spinner</title><link rel="stylesheet" href="/fonts.css"><link rel="stylesheet" href="/guide.css">${library ? '<link rel="stylesheet" href="/documentation.css">' : ''}<script type="module" src="/guide-reader.js"></script></head><body class="walkthrough${library ? ' documentation-library' : ''}"><header><a href="/?level=2" target="_top" data-guide-simulator>Simulator ↗</a><a href="/learn.html">Docs & tutorials</a></header><main><h1>${escape(title)}</h1><p id="reader-status" role="status" aria-live="polite"></p>${library ? '' : guideContents(chapters)}${body}</main><footer><a href="/learn.html">Docs & tutorials</a>${library ? ' · <a href="/studies.html">Supporting studies and research</a>' : ''}</footer></body></html>`;
}
const generalDocs = [
  [
    '/how-it-works.html',
    'Methods and assumptions',
    'What the simulations calculate, and where their assumptions apply.',
  ],
  ['/guide.html#views', 'Controls and plots', 'How to use the workspace and read its outputs.'],
  [
    '/qualification.html',
    'Evidence and accuracy',
    'Compare numerical checks with experimental evidence.',
  ],
];
const models = [
  {
    title: 'Marathon centrifuge',
    href: '/?level=2',
    image: '/renders/centrifuge.webp',
    alt: 'Cutaway render of a cylindrical centrifuge with external coils.',
    text: 'Follow electrical drive, plasma rotation, and isotope separation.',
    reading: [
      ['/start.html', 'Start the tutorial'],
      ['/guide.html', 'Rotation and separation'],
      ['/tutorial-03.html', 'Heat and energy'],
      ['/tutorial-04.html', 'Collection'],
    ],
  },
  {
    title: 'Marathon beam reactor',
    href: '/?level=2&machine=source',
    image: '/renders/beam-target.webp',
    alt: 'Render of a beam source, acceleration electrodes, and cooled target.',
    text: 'Follow the ion beam to its target. Compare neutron output and target heating.',
    reading: [['/tutorial-07.html', 'Start the tutorial']],
  },
  {
    title: 'Antares',
    href: '/antares.html',
    image: '/renders/antares.png',
    alt: 'Render of the illustrative reactor assembly used in the Antares study.',
    text: 'Study reactor physics, materials, and accelerator engineering.',
    reading: [
      ['/antares-reactor.html', 'Reactor'],
      ['/antares-materials.html', 'Materials'],
      ['/antares-accelerator.html', 'Accelerator'],
    ],
  },
];
/** Build the documentation library without loading a simulation. @returns {string} */
export function documentationPage() {
  const statusNote =
    '<p class="status-note"><strong>Project status:</strong> The <a href="/?level=2" target="_top">Marathon centrifuge &amp; beam-source workbench</a> is the primary refined experience in this release. Antares, Laurelin, and SMES are work-in-progress companion labs bundled alongside it.</p>';
  const docs = `<section aria-labelledby="documentation"><h2 id="documentation">General documentation</h2><div class="documentation-links">${generalDocs.map(([href, title, text]) => `<a href="${href}"><h3>${title}</h3><p>${text}</p></a>`).join('')}</div></section>`;
  const gallery = `<section aria-labelledby="models"><h2 id="models">Models and tutorials</h2><div class="model-library">${models.map((model) => `<article><a class="model-preview" href="${escape(model.href)}" target="_top" aria-label="Open ${model.title}"><img src="${model.image}" alt="${model.alt}" width="1600" height="900" loading="lazy"></a><h3><a href="${escape(model.href)}" target="_top">${model.title}</a></h3><p>${model.text}</p><nav aria-label="${model.title} reading">${model.reading.map(([href, label]) => `<a href="${href}">${label}</a>`).join('')}</nav></article>`).join('')}</div><p class="render-note">Renders show illustrative hardware. Each model explains its sources and assumptions.</p></section>`;
  return page('Docs & tutorials', statusNote + docs + gallery, [], true);
}
/** Preserve specialist routes and exercises outside the main library. @returns {string} */
export function studiesPage() {
  const references =
    '<section><h2 id="references">Reference models and research</h2><p>These supporting studies address specific physics questions. They are separate from the main machine tutorials.</p><dl><dt><a href="/?level=2&amp;machine=blanket" target="_top">Fusion plant reference</a></dt><dd>A generic blanket and fuel account, used to explain the wider fusion system.</dd><dt><a href="/laurelin.html" target="_top">Laurelin compression study</a> (WIP)</dt><dd>A separate pulsed-compression model with its own energy account.</dd><dt><a href="/smes.html" target="_top">SMES storage study</a> (WIP)</dt><dd>20 K REBCO toroid and 4.2 K NbTi solenoid field, mechanics, quench and measured-telemetry economics.</dd><dt><a href="/?level=1" target="_top">Single-particle mass filter</a></dt><dd>A simplified orbit model. It does not calculate a collisional separator.</dd><dt><a href="/?level=3#method-guide" target="_top">Separation model comparisons</a></dt><dd>Compare the assumptions of different separation mechanisms.</dd><dt><a href="/?level=4" target="_top">Numerical research records</a></dt><dd>Inspect retained calculation records and numerical checks.</dd></dl></section>';
  const tutorials = `<section><h2 id="tutorials">Additional reading</h2><ul>${numberedTutorials.map((t) => `<li><a href="/tutorial-${t.number}.html">Tutorial ${Number(t.number)} · ${escape(t.title)}</a></li>`).join('')}<li><a href="/tutorial-05.html#chronology">Fusion fuel account</a></li><li><a href="/equilibrium.html">Equilibrium composition and collection</a></li><li><a href="/systems.html">System reference</a></li></ul></section>`;
  const routes = `<section id="project-route"><h2>Study and assessment tasks</h2><p>Use these tasks for a deeper study after the machine tutorial.</p><table><caption>Study tasks</caption><thead><tr><th scope="col">Study and prerequisite</th><th scope="col">First task</th><th scope="col">Final task</th></tr></thead><tbody>${PROJECT_ROUTES.map((item) => `<tr><th scope="row"><a href="${item.lesson}" target="_top">${escape(item.name)}</a><p>${escape(item.prerequisite)}</p><a href="${item.simulator}" target="_top">Open the model</a></th><td>${escape(item.first)}</td><td>${escape(item.exit)}</td></tr>`).join('')}</tbody></table><p>Page visits do not establish competence. Use an unfamiliar case and an independent reviewer.</p></section>`;
  const practice =
    '<section id="project-practice" aria-label="Model choice and engineering decision practice"><h2>Model choice practice</h2><p>Enable JavaScript for interactive practice.</p></section>';
  return page('Supporting studies and research', references + tutorials + routes + practice, [
    ['references', 'Reference models and research'],
    ['tutorials', 'Additional reading'],
    ['project-route', 'Study tasks'],
    ['project-practice', 'Model choice practice'],
  ]);
}
