export type AtomRouteId = 'gallery' | 'centrifuge' | 'source' | 'smes' | 'xlight' | 'antares' | 'docs' | 'why';
export type StudyId = Exclude<AtomRouteId, 'gallery' | 'docs' | 'why'>;

export interface AtomShellOptions {
  active: AtomRouteId;
  extraActions?: HTMLElement[];
  /** Studies that share one page. The header shows them as a switch; return true to handle the change in place. */
  siblings?: readonly StudyId[];
  onSelectStudy?: (id: StudyId) => boolean;
}

/** The page that says why the site exists. It sits at the top right on every page. */
export const WHY_PAGE = { label: 'why this project?', href: '/why.html' } as const;

/** The two top-level tabs. Every study lives inside the collection. */
export const ATOM_TABS: readonly { id: 'gallery' | 'docs'; label: string; href: string }[] = [
  { id: 'gallery', label: 'Collection', href: '/' },
  { id: 'docs', label: 'Docs', href: '/learn.html' },
];

/** `short` ends `label`; narrow headers drop the rest. */
export const STUDIES: Record<StudyId, { label: string; href: string; short?: string }> = {
  centrifuge: { label: 'Plasma Centrifuge', href: '/marathon.html', short: 'Centrifuge' },
  source: { label: 'Beam Target', href: '/marathon.html?machine=source' },
  smes: { label: 'SMES', href: '/smes.html' },
  xlight: { label: 'xLight EUV FEL', href: '/xlight.html', short: 'xLight' },
  antares: { label: 'Antares', href: '/antares.html' },
};

const isStudy = (id: AtomRouteId): id is StudyId => id in STUDIES;

/** Sets the page's colour theme. Study pages take the study's own accent from tokens.css. */
export function applyStudyTheme(doc: Document, id: AtomRouteId) {
  doc.documentElement.dataset.study = id;
}

export function mountAtomShell(host: HTMLElement, options: AtomShellOptions) {
  const doc = host.ownerDocument;

  const header = doc.createElement('header');
  header.className = 'ap-shell-header';

  const lead = doc.createElement('div');
  lead.className = 'ap-shell-lead';
  const brand = doc.createElement('a');
  brand.className = 'ap-shell-brand';
  brand.href = '/';
  brand.textContent = 'atom planetarium';
  const crumb = doc.createElement('a');
  crumb.className = 'ap-shell-study';
  lead.append(brand, crumb);
  const switches = new Map<StudyId, HTMLAnchorElement>();
  if (options.siblings?.length) {
    const group = doc.createElement('nav');
    group.className = 'ap-shell-siblings';
    group.setAttribute('aria-label', 'Machine');
    for (const id of options.siblings) {
      const a = doc.createElement('a');
      a.href = STUDIES[id].href;
      const { label, short } = STUDIES[id];
      if (short && label.endsWith(short) && short !== label) {
        const rest = doc.createElement('span');
        rest.className = 'ap-shell-long';
        rest.textContent = label.slice(0, -short.length);
        a.append(rest, short);
        // Narrow headers hide part of the label; the link keeps its full name.
        a.setAttribute('aria-label', label);
      } else a.textContent = label;
      a.dataset.study = id;
      a.addEventListener('click', (e) => {
        if (options.onSelectStudy?.(id) === true) e.preventDefault();
      });
      switches.set(id, a);
      group.append(a);
    }
    crumb.replaceWith(group);
  }

  const nav = doc.createElement('nav');
  nav.className = 'ap-shell-nav';
  nav.setAttribute('aria-label', 'Primary navigation');
  const tabs = new Map<'gallery' | 'docs', HTMLAnchorElement>();
  for (const tab of ATOM_TABS) {
    const a = doc.createElement('a');
    a.href = tab.href;
    a.textContent = tab.label;
    tabs.set(tab.id, a);
    nav.append(a);
  }

  const actions = doc.createElement('div');
  actions.className = 'ap-shell-actions';
  for (const el of options.extraActions ?? []) actions.append(el);
  const why = doc.createElement('a');
  why.className = 'ap-shell-why';
  why.href = WHY_PAGE.href;
  why.textContent = WHY_PAGE.label;
  actions.append(why);

  const setActive = (id: AtomRouteId) => {
    applyStudyTheme(doc, id);
    const tab = id === 'docs' ? 'docs' : id === 'why' ? null : 'gallery';
    for (const [tabId, link] of tabs) {
      if (tabId === tab) link.setAttribute('aria-current', id === tab ? 'page' : 'true');
      else link.removeAttribute('aria-current');
    }
    if (id === 'why') why.setAttribute('aria-current', 'page');
    else why.removeAttribute('aria-current');
    for (const [studyId, link] of switches) {
      if (studyId === id) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    }
    if (isStudy(id)) {
      crumb.hidden = false;
      crumb.href = STUDIES[id].href;
      crumb.textContent = STUDIES[id].label;
      crumb.setAttribute('aria-current', 'page');
    } else {
      crumb.hidden = true;
      crumb.removeAttribute('href');
      crumb.textContent = '';
    }
  };

  header.append(lead, nav, actions);
  host.replaceChildren(header);
  setActive(options.active);

  return { setActive };
}
