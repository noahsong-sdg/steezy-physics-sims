import '../../ui/shell/tokens.css';
import '../../ui/shell/shell.css';
import './smes.css';
import { mountAtomShell, DEFAULT_SCOPES } from '../../ui/shell/shell.js';
import { loadSmesProgress, saveSmesProgress } from './smes-progress.js';
import type { ExplorerScenario } from './smes-model.js';

mountAtomShell(document.getElementById('atom-shell')!, {active: 'smes', scope: DEFAULT_SCOPES.smes});
const host = document.getElementById('smes-view')!;
let progress = loadSmesProgress(), scenario = progress.scenario;
let cleanup: (() => void) | undefined, active = '', generation = 0;
function persist(view: typeof progress.lastView) {
  progress = loadSmesProgress();
  saveSmesProgress({...progress, lastView: view, scenario});
}
function apply(next: ExplorerScenario) { scenario = {...next}; persist('explorer'); location.hash = 'explorer'; }
async function route() {
  const hash = location.hash.slice(1);
  const view = hash.startsWith('win-') ? 'economics' : hash === 'gallery' ? 'gallery' : hash.startsWith('course') ? 'course' : hash === 'explorer' || !hash ? 'explorer' : 'reference';
  if (view === active) return;
  document.body.dataset.smesMode = view === 'explorer' ? 'workbench' : 'doc';
  document.querySelectorAll<HTMLElement>('.smes-sections, .smes-footer').forEach(el => { el.hidden = view === 'explorer'; });
  active = view; const current = ++generation;
  cleanup?.(); cleanup = undefined; host.replaceChildren();
  document.querySelectorAll<HTMLAnchorElement>('.smes-sections a').forEach(a => {
    const selected = a.hash === (view === 'economics' ? '#win-1' : `#${view}`);
    if (selected) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  });
  if (view !== 'reference') persist(view);
  if (view === 'explorer') {
    const {mountSmesExplorer} = await import('./smes-explorer.js');
    if (current === generation) cleanup = mountSmesExplorer(host, scenario, next => {scenario = next; persist('explorer');});
  } else if (view === 'gallery') {
    const {mountSmesGallery} = await import('./smes-gallery.js');
    if (current === generation) cleanup = mountSmesGallery(host, scenario, apply);
  } else if (view === 'economics') {
    const {mountSmesPresentation} = await import('./smes-presentation.js');
    if (current === generation) cleanup = mountSmesPresentation(host, apply);
  } else if (view === 'course') {
    const {mountSmesCourse} = await import('./smes-course.js');
    if (current === generation) cleanup = mountSmesCourse(host);
  } else {
    const {default: reference} = await import('./smes-reference.html?raw');
    if (current !== generation) return;
    host.innerHTML = `<article class="smes-live smes-reference">${reference}</article>`;
    host.querySelectorAll('a[href="#scope"]').forEach(a => a.addEventListener('click', e => {
      e.preventDefault(); document.querySelector<HTMLButtonElement>('.ap-shell-scope-trigger')!.click();
    }));
    if (hash !== 'reference') document.getElementById(hash)?.scrollIntoView();
  }
}
window.addEventListener('hashchange', () => {void route();});
void route();
