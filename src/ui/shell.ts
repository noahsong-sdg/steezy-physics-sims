export type AtomRouteId = 'gallery' | 'centrifuge' | 'source' | 'smes' | 'antares' | 'docs';

export interface ScopeProfile {
  title: string;
  subtitle: string;
  solves: string;
  verification: string;
  omits: string;
  calibration: string;
  links?: { label: string; href: string }[];
}

export interface AtomShellOptions {
  active: AtomRouteId;
  scope?: ScopeProfile;
  onSelectRoute?: (id: AtomRouteId, href: string) => boolean | void;
  extraActions?: HTMLElement[];
}

export const ATOM_ROUTES: readonly { id: AtomRouteId; label: string; href: string }[] = [
  { id: 'gallery', label: 'Collection', href: '/' },
  { id: 'centrifuge', label: 'Centrifuge', href: '/marathon.html' },
  { id: 'source', label: 'Beam Target', href: '/marathon.html?machine=source' },
  { id: 'smes', label: 'SMES', href: '/smes.html' },
  { id: 'antares', label: 'Antares', href: '/antares.html' },
  { id: 'docs', label: 'Docs', href: '/learn.html' },
];

export const DEFAULT_SCOPES: Record<Exclude<AtomRouteId, 'docs'>, ScopeProfile> = {
  gallery: {
    title: 'Atom Planetarium — Scope & Trust',
    subtitle: 'Four self-contained hardware and physics studies, each honest about what it solves and what lies outside its equations.',
    solves: 'Browser-native Rust/WASM PDE solvers for Marathon plasma isotope separation and 1D D–T beam-target physics, an audited superconducting magnet storage study (SMES), and an exploratory Antares microreactor study.',
    verification: '36 Rust unit tests, 44 native WASM-vs-TypeScript parity checks (<10⁻¹¹ relative error), conservation ledgers, and cryptographic worker/release manifests.',
    omits: 'Full 3D MHD/CFD, proprietary hardware geometries, and experimental calibration against unpublished company hardware.',
    calibration: 'Bench measurements on real coils, rotating plasma columns, irradiated targets, and reactor materials.',
    links: [
      { label: 'Numerical qualification & public data →', href: '/qualification.html' },
      { label: 'Docs & tutorials →', href: '/learn.html' },
    ],
  },
  centrifuge: {
    title: 'Marathon Plasma Centrifuge — Scope',
    subtitle: 'Coupled radial transport and thermal limits in a J×B-driven rotating gas column.',
    solves: 'Implicit Scharfetter–Gummel barodiffusion on 64 equal-volume radial cells coupled to two-way angular momentum conservation and an enthalpy-primary NIST Shomate tungsten liner (Rust/WASM).',
    verification: 'Strict positivity and mass conservation to <2×10⁻¹⁰, discrete energy closure across adaptive backward-Euler step doubling, and <10⁻¹¹ Rust/WASM parity.',
    omits: '3D end-wall secondary flows, plasma sheath micro-instabilities, multi-stage cascade plumbing, and post-failure vessel fracture.',
    calibration: 'Optical rotation profiles, wall thermocouple transients, and mass-spectrometer collector draws from physical hardware.',
    links: [
      { label: 'Public-data qualification →', href: '/qualification.html' },
      { label: 'Centrifuge tutorials →', href: '/start.html' },
    ],
  },
  source: {
    title: 'Marathon D–T Beam Target — Scope',
    subtitle: 'Depth-resolved deuteron slowing, isotope depletion, and pulsed heat conduction.',
    solves: '1D coupled Rosenbrock23 PDE combining Geant4 v11.4.0 ICRU49 stopping, Bosch–Hale D–T reactivity, evolving depth stoichiometry, and two-region film/backing heat transfer (Rust/WASM), feeding first-flight neutron transport.',
    verification: 'Exact piecewise energy partitioning, <10⁻¹¹ Rust/WASM parity across steady, pulsed, radiation-backed, and diffusing target regimes.',
    omits: '3D beam hot spots, sputtering/blistering erosion, full scattered-neutron Monte Carlo, and net plant electricity conversion.',
    calibration: 'Measured neutron yield curves, infrared surface thermography, and post-irradiation depth profiling.',
    links: [
      { label: 'Beam-target tutorial →', href: '/tutorial-07.html' },
      { label: 'Public-data qualification →', href: '/qualification.html' },
    ],
  },
  smes: {
    title: 'SMES Storage Study — Scope',
    subtitle: 'Techno-economic and electromagnetic feasibility of a 25 MJ superconducting toroid for a 20 MW AI cluster.',
    solves: 'Brandt–Indenbom / Bean AC hysteresis loss scaling, no-insulation coil discharge power ceiling, structural weld-fatigue limits, and 20-year TCO against supercapacitors and LFP.',
    verification: 'Cross-checked against Green & Strauss 34-magnet empirical scaling, ERCOT 10 MW / 5 s ramp rules, and 3D contact stress models.',
    omits: 'Vendor-specific cryogenic plant quotes, live quench-protection transient testing, and site-specific utility interconnection tariffs.',
    calibration: 'Commercial REBCO magnet quotes, full-scale AC-loss calorimetry, and cryogenic weld fatigue testing past 10⁶ cycles.',
  },
  antares: {
    title: 'Antares Microreactor — Scope',
    subtitle: 'Exploratory cutaway study built from public Antares descriptions to learn heat-pipe microreactor and SiC materials engineering.',
    solves: 'Interactive subsystem anatomy, ideal scaling equations for each reactor stage, and recorded classical molecular-dynamics snapshots of β-SiC (LAMMPS / Erhart–Albe).',
    verification: 'All scaling expressions match textbook limits; recorded MD trajectories are preserved verbatim alongside literature Green–Kubo benchmarks.',
    omits: 'Not Antares hardware specifications. Classical MD boxes (5.3 nm) are ballistic-limited (~4.2 W/m·K vs ~64–68 W/m·K bulk) and do not predict bulk SiC conductivity.',
    calibration: 'Converged Green–Kubo / DFT-trained interatomic potentials and published microreactor thermal-hydraulics data.',
  },
};

export function mountAtomShell(host: HTMLElement, options: AtomShellOptions) {
  const doc = host.ownerDocument;
  let currentScope = options.scope;

  const header = doc.createElement('header');
  header.className = 'ap-shell-header';

  const brand = doc.createElement('a');
  brand.className = 'ap-shell-brand';
  brand.href = '/';
  brand.textContent = 'atom planetarium';
  if (options.onSelectRoute) {
    brand.addEventListener('click', (e) => {
      if (options.onSelectRoute?.('gallery', '/') === true) e.preventDefault();
    });
  }

  const nav = doc.createElement('nav');
  nav.className = 'ap-shell-nav';
  nav.setAttribute('aria-label', 'Primary navigation');

  const navLinks = new Map<AtomRouteId, HTMLAnchorElement>();
  for (const route of ATOM_ROUTES) {
    const a = doc.createElement('a');
    a.href = route.href;
    a.textContent = route.label;
    if (route.id === options.active) a.setAttribute('aria-current', 'page');
    if (options.onSelectRoute) {
      a.addEventListener('click', (e) => {
        if (options.onSelectRoute?.(route.id, route.href) === true) e.preventDefault();
      });
    }
    navLinks.set(route.id, a);
    nav.append(a);
  }

  const actions = doc.createElement('div');
  actions.className = 'ap-shell-actions';
  if (options.extraActions) {
    for (const el of options.extraActions) actions.append(el);
  }

  let backdrop: HTMLDivElement | null = null;
  let scopeTitleEl: HTMLHeadingElement | null = null;
  let scopeIntroEl: HTMLParagraphElement | null = null;
  let tierBodies: HTMLParagraphElement[] = [];
  let scopeFooterEl: HTMLDivElement | null = null;

  const renderScope = (profile: ScopeProfile) => {
    if (!scopeTitleEl || !scopeIntroEl || !scopeFooterEl) return;
    scopeTitleEl.textContent = profile.title;
    scopeIntroEl.textContent = profile.subtitle;
    const texts = [profile.solves, profile.verification, profile.omits, profile.calibration];
    tierBodies.forEach((el, i) => {
      el.textContent = texts[i] ?? '';
    });
    scopeFooterEl.innerHTML = '';
    for (const link of profile.links ?? []) {
      const a = doc.createElement('a');
      a.href = link.href;
      a.textContent = link.label;
      scopeFooterEl.append(a);
    }
  };

  if (currentScope) {
    const trigger = doc.createElement('button');
    trigger.type = 'button';
    trigger.className = 'ap-shell-scope-trigger';
    trigger.textContent = 'Scope & trust';
    actions.append(trigger);

    backdrop = doc.createElement('div');
    backdrop.className = 'ap-scope-backdrop';
    backdrop.hidden = true;
    backdrop.setAttribute('role', 'dialog');
    backdrop.setAttribute('aria-modal', 'true');
    backdrop.setAttribute('aria-label', 'Scope and trust');

    const drawer = doc.createElement('div');
    drawer.className = 'ap-scope-drawer';

    const head = doc.createElement('div');
    head.className = 'ap-scope-head';
    scopeTitleEl = doc.createElement('h2');
    const closeBtn = doc.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'ap-scope-close';
    closeBtn.textContent = 'Close';
    head.append(scopeTitleEl, closeBtn);

    scopeIntroEl = doc.createElement('p');
    scopeIntroEl.className = 'ap-scope-intro';

    drawer.append(head, scopeIntroEl);
    const tierHeadings = [
      'What this solves',
      'Numerical verification',
      'What is omitted',
      'What would calibrate it',
    ];
    tierBodies = tierHeadings.map((heading) => {
      const section = doc.createElement('section');
      section.className = 'ap-scope-tier';
      const h3 = doc.createElement('h3');
      h3.textContent = heading;
      const p = doc.createElement('p');
      section.append(h3, p);
      drawer.append(section);
      return p;
    });

    scopeFooterEl = doc.createElement('div');
    scopeFooterEl.className = 'ap-scope-footer';
    drawer.append(scopeFooterEl);
    backdrop.append(drawer);
    doc.body.append(backdrop);
    renderScope(currentScope);

    const open = () => {
      if (backdrop) backdrop.hidden = false;
    };
    const close = () => {
      if (backdrop) backdrop.hidden = true;
    };
    trigger.addEventListener('click', open);
    closeBtn.addEventListener('click', close);
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) close();
    });
    doc.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && backdrop && !backdrop.hidden) close();
    });
  }

  header.append(brand, nav, actions);
  host.replaceChildren(header);

  return {
    setActive(id: AtomRouteId) {
      for (const [routeId, link] of navLinks) {
        if (routeId === id) link.setAttribute('aria-current', 'page');
        else link.removeAttribute('aria-current');
      }
    },
    setScope(profile: ScopeProfile) {
      currentScope = profile;
      renderScope(profile);
    },
  };
}
