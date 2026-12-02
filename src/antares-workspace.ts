import {
  graduateTransportTheory,
  graduateTransportStudy,
  mountGraduateStudy,
} from './antares-graduate-study.js';
import { equationButton, mountAntaresDerivations } from './antares-derivations.js';
import {
  materialsIntroduction,
  materialsTransportReading,
  materialsEngineeringReading,
  REACTOR_CHAPTERS,
  acceleratorCaption,
} from './antares-chapters.js';
export type AntaresPage = 'reactor' | 'materials' | 'accelerator';
export const ANTARES_NOTE =
  "note: this is not actually antares's reactor. i just took some things they said about their tech in public, wanted to learn more about it, and asked codex to extrapolate in such a way I could learn about their tech stack and what types of engineering hurdles they face! so its all w a grain of salt";
export function antaresPage(path: string): AntaresPage | 'index' {
  return /antares-reactor(?:\.html)?\/?$/.test(path)
    ? 'reactor'
    : /antares-materials(?:\.html)?\/?$/.test(path)
      ? 'materials'
      : /antares-accelerator(?:\.html)?\/?$/.test(path)
        ? 'accelerator'
        : 'index';
}
export function legacyAntaresDestination(hash: string) {
  if (!hash) return null;
  const page = /material|transport|vacancy|atomic|thermal/.test(hash)
    ? 'materials'
    : /accelerator/.test(hash)
      ? 'accelerator'
      : 'reactor';
  return `/antares-${page}.html${hash}`;
}
export function addAntaresHeading(title: string) {
  document.querySelector('h1')!.textContent = title;
  if (antaresPage(location.pathname) === 'index') {
    const note = document.createElement('p');
    note.className = 'project-note';
    note.textContent = ANTARES_NOTE;
    document.querySelector('.intro')!.append(note);
  }
  const nav = document.createElement('nav');
  nav.className = 'antares-pages';
  nav.setAttribute('aria-label', 'Antares subjects');
  nav.innerHTML =
    '<a href="/antares.html">Antares overview</a><a href="/antares-reactor.html">Reactor</a><a href="/antares-materials.html">Materials</a><a href="/antares-accelerator.html">Accelerator</a>';
  for (const link of nav.querySelectorAll('a'))
    if (antaresPage(new URL(link.href).pathname) === antaresPage(location.pathname))
      link.setAttribute('aria-current', 'page');
  document.querySelector('.intro')!.after(nav);
  document.title = `${title} — atom planetarium`;
}
/** Reuse the existing lessons and controls inside one connected three-panel workspace. */
export function mountAntaresWorkspace(page: AntaresPage) {
  addAntaresHeading(
    page === 'reactor'
      ? 'Antares reactor'
      : page === 'materials'
        ? 'Study heat transport in SiC'
        : 'Study how fields change a particle beam',
  );
  const main = document.querySelector('main')!,
    workspace = document.createElement('div');
  workspace.className = 'study-workspace';
  const model = document.createElement('section'),
    plots = document.createElement('section'),
    reading = document.createElement('section');
  model.className = 'study-model';
  plots.className = 'study-plots';
  reading.className = 'study-reading';
  model.setAttribute('aria-label', 'Interactive 3D model');
  plots.setAttribute('aria-label', 'Equations and plots');
  reading.setAttribute('aria-label', 'Explanation and engineering choices');
  const visuals = document.createElement('div');
  visuals.className = 'study-visuals';
  visuals.append(model, plots);
  workspace.append(visuals, reading);
  document.querySelector('.antares-pages')!.after(workspace);
  const disclosure = (id: string, title: string, nodes: Element[]) => {
    const details = document.createElement('details');
    details.id = id;
    details.className = 'chapter-appendix';
    const summary = document.createElement('summary');
    summary.textContent = title;
    details.append(summary, ...nodes);
    reading.append(details);
    return details;
  };
  const figure = (node: Element, number: number, caption: string) => {
    const wrapper = document.createElement('figure');
    wrapper.id = `study-figure-${number}`;
    node.before(wrapper);
    const label = document.createElement('figcaption');
    label.textContent = `Figure ${number}. ${caption}`;
    wrapper.append(node, label);
    return label;
  };
  const move = (id: string, parent: HTMLElement) => {
    const node = document.getElementById(id);
    if (node) parent.append(node);
  };
  if (page === 'reactor') {
    move('reactor-foundations', model);
    const lesson = document.getElementById('component-lesson')!;
    const text = lesson.children[0] as HTMLElement;
    lesson.id = 'inactive-component-lesson';
    text.id = 'component-lesson';
    text.tabIndex = -1;
    reading.append(text);
    plots.append(lesson.children[0]);
    const notes = [
      document.getElementById('material')!,
      document.getElementById('explanation')!,
      document.getElementById('limit')!,
    ];
    disclosure('component-model-notes', 'Sources and model limits', notes);
    disclosure('component-practice', 'Additional practice: compare component and plant choices', [
      document.getElementById('process-lesson-host')!,
    ]);
    disclosure('reactor-sequence', 'Follow heat through the complete system', [
      document.querySelector('.flow-lesson')!,
    ]);
    const caption = figure(
      document.getElementById('lesson-plot')!,
      2,
      REACTOR_CHAPTERS.core.caption,
    );
    caption.id = 'response-caption';
  } else if (page === 'materials') {
    move('reactor-foundations', model);
    const chapter = document.createElement('article');
    chapter.className = 'chapter-reading';
    chapter.innerHTML = materialsIntroduction();
    reading.append(chapter);
    move('material-foundations', reading);
    const atoms = document.createElement('section');
    atoms.className = 'chapter-section';
    atoms.innerHTML =
      '<h3>What an atomic trajectory can establish</h3><p>Molecular dynamics advances atomic positions using an interatomic potential. Density functional theory instead calculates electronic structure. These records use classical molecular dynamics, so their accuracy depends on the potential.</p><p>Figure 4 gives temperature against time for the selected snapshot record. Temperature follows atomic kinetic energy after accounting for constraints. A temperature trace can expose numerical instability, but it cannot supply a spatial heat flux or conductivity.</p>';
    reading.append(atoms);
    move('atomic-panel', reading);
    const equations = document.createElement('div');
    equations.className = 'equation-reading';
    equations.innerHTML =
      '<h2>Calculate conductivity from the record</h2>' +
      equationButton('transport', 'κ = |J| / |dT/dx|; J = P/(2A)') +
      '<p>Fourier’s law connects heat flux J to temperature gradient dT/dx. The periodic cell has two heat paths through cross section A.</p>' +
      equationButton('transport', 'P = ½(|dEhot/dt| + |dEcold/dt|)') +
      '<p>Fit the reservoir energy slopes for power P. Fit the interior temperature profile for the gradient. These plots use the selected transport record.</p>';
    plots.append(equations);
    move('transport-status', plots);
    const figures = document.createElement('div');
    figures.id = 'transport-figures';
    plots.append(figures);
    move('transport-parameters', figures);
    const plot = (id: string, number: number, caption: string) => {
      move(id, figures);
      const node = document.getElementById(id);
      if (node) {
        node.setAttribute('viewBox', '-12 0 532 250');
        figure(node, number, caption);
      }
    };
    plot(
      'transport-profile',
      2,
      'Recorded temperature against position. Gold and blue bands locate the reservoirs. Dashed lines fit the interior gradients. Compare the two paths and measurement windows before using an average.',
    );
    plot(
      'transport-energy',
      3,
      'Energy added and removed by the reservoirs against time. Their slope magnitudes estimate power. Similar slopes support energy balance; they do not alone establish a stable temperature gradient.',
    );
    plots.append(
      Object.assign(document.createElement('div'), {
        innerHTML: equationButton('temperature', 'T = 2Ekin/(f kB)'),
      }),
    );
    const temperature = document.createElement('p');
    temperature.textContent =
      'The atomic temperature plot uses T = 2Ekin/(f kB). Ekin is kinetic energy, f counts independent velocity components, and kB is Boltzmann’s constant. Atomic snapshots are a separate selected record, identified by their own controls.';
    plots.append(temperature);
    const atomicTitle = document.createElement('h3');
    atomicTitle.textContent = 'Temperature of the atomic snapshot record';
    plots.append(atomicTitle);
    move('atomic-plot', plots);
    figure(
      document.getElementById('atomic-plot')!,
      4,
      'Temperature against time for the selected atomic snapshot record. This is separate from the transport selection. The trace tests numerical behavior, rather than spatial heat transport.',
    );
    const transport = document.createElement('article');
    transport.className = 'chapter-reading';
    transport.innerHTML = graduateTransportTheory() + materialsTransportReading();
    reading.append(transport);
    move('transport-lesson', reading);
    const graduate = document.createElement('article');
    graduate.innerHTML = graduateTransportStudy();
    reading.append(graduate);
    mountGraduateStudy(graduate);
    const engineering = document.createElement('article');
    engineering.className = 'chapter-reading';
    engineering.innerHTML = materialsEngineeringReading();
    reading.append(engineering);
    move('thermal-host', reading);
    disclosure('material-vacancy-appendix', 'Additional study: vacancy formation energy', [
      document.getElementById('vacancy-lesson')!,
    ]);
    const h = reading.querySelector('#transport-lesson h2');
    if (h) h.textContent = 'Check whether the conductivity estimate is stable';
  } else {
    const section = document.getElementById('accelerator-foundations')!;
    model.append(section.querySelector('.canvas-wrap')!);
    move('accelerator-graphics-status', model);
    const lesson = section.querySelector('.lesson')!;
    reading.append(lesson.children[0]);
    plots.append(lesson.children[0]);
    reading.prepend(section);
    lesson.remove();
    const caption = figure(
      document.getElementById('accelerator-plot')!,
      2,
      acceleratorCaption('electric', false).replace('Figure 2. ', ''),
    );
    caption.id = 'response-caption';
  }
  const modelFigure = document.createElement('figure');
  modelFigure.id = 'study-figure-1';
  modelFigure.append(...model.children);
  model.append(modelFigure);
  const modelCaption = document.createElement('figcaption');
  modelCaption.textContent =
    page === 'reactor'
      ? 'Figure 1. Illustrative reactor assembly. Select a component in the model or the list. '
      : page === 'materials'
        ? 'Figure 1. Generic fuel particle or selected atomic record. Layer colors identify coating materials. Atomic colors identify silicon and carbon, rather than temperature.'
        : 'Figure 1. Illustrative accelerator regions. Electric fields transfer energy; magnets change direction; vacuum reduces gas collisions. Selection updates the chapter and Figure 2.';
  modelFigure.append(modelCaption);
  if (page === 'reactor') modelCaption.append(document.getElementById('scale-note')!);
  move('sources', reading);
  mountAntaresDerivations(document);
  // The source template also contains controls for the other subjects. They do not enter this workspace.
  const archive = document.createElement('div');
  archive.hidden = true;
  archive.id = 'inactive-subject-controls';
  for (const child of [...main.children])
    if (child !== workspace && !child.matches('.intro,.antares-pages')) archive.append(child);
  main.append(archive);
  for (const [selector, id] of [
    ['#vacancy-lesson details>p:first-of-type', 'vacancy'],
    ['#thermal-tradeoff details>p:nth-of-type(-n+2)', 'thermal'],
  ] as const) {
    for (const p of reading.querySelectorAll(selector)) {
      const holder = document.createElement('div');
      holder.innerHTML = equationButton(id, p.textContent);
      p.replaceWith(holder);
    }
  }
  document.querySelectorAll('.eyebrow').forEach((node) => node.remove());
  document.querySelectorAll<HTMLAnchorElement>('a[href^="#"]').forEach((link) => {
    const target = link.hash;
    if (target && !document.getElementById(target.slice(1)))
      link.href = legacyAntaresDestination(target)!;
  });
  if (page !== 'accelerator') (document.querySelector('.view-links') as HTMLElement).hidden = true;
  const revealFragment = () => {
    const target = document.getElementById(location.hash.slice(1));
    if (!target) return;
    for (let parent = target.parentElement; parent; parent = parent.parentElement)
      if (parent.tagName === 'DETAILS') (parent as HTMLDetailsElement).open = true;
    target.scrollIntoView({ block: 'start' });
  };
  document.defaultView!.addEventListener('hashchange', revealFragment);
  document.defaultView!.requestAnimationFrame(() => {
    if (location.hash) revealFragment();
    else document.defaultView!.scrollTo(0, 0);
  });
  return { model, plots, reading };
}
