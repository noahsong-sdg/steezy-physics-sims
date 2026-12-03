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
      {label:'Marathon patent',href:'https://patents.google.com/patent/WO2026064411A1/en'},
      {label:'Marathon fuel cycle',href:'https://www.marathonfusion.com/fusion-energy/'},
      {label:'Tritium-Lean study',href:'https://arxiv.org/html/2410.05238v2#S7.SS2'},
      {label:'Centrifuge thermal study',href:'https://arxiv.org/abs/2607.28208'},
      {label:'NIST lithium vapor pressure',href:'https://webbook.nist.gov/cgi/cbook.cgi?ID=C7439932&Mask=4'},
      {label:'NIST tungsten heat capacity',href:'https://webbook.nist.gov/cgi/cbook.cgi?ID=C7440337&Mask=2'},
      {label:'Tungsten thermal properties',href:'https://arxiv.org/abs/1703.06302'},
    ],
  },
  source: {
    title: 'Marathon D–T Beam Target — Scope',
    subtitle: 'Depth-resolved deuteron slowing, isotope depletion, and pulsed heat conduction.',
    solves: '1D coupled Rosenbrock23 PDE combining Geant4 v11.4.0 ICRU49 stopping, Bosch–Hale D–T reactivity, evolving depth stoichiometry, and two-region film/backing heat transfer (Rust/WASM), feeding first-flight neutron transport.',
    verification: 'Exact piecewise energy partitioning and <10⁻¹¹ Rust/WASM parity across steady, pulsed, radiation-backed, and diffusing target regimes. Fixed-condition SALAMANDER numerical comparison: 100 keV, 10 mA over 0.01 m², fully loaded 10²¹/m² film, 10 s beam then 5 s cooling. Recorded steady maximum: copper 314.150510 K; stainless steel 316 314.150510 K. These fixed-condition records are numerical benchmarks, separate from live beam controls.',
    omits: '3D beam hot spots, sputtering/blistering erosion, full scattered-neutron Monte Carlo, and net plant electricity conversion.',
    calibration: 'Measured neutron yield curves, infrared surface thermography, and post-irradiation depth profiling.',
    links: [
      { label: 'Beam-target tutorial →', href: '/tutorial-07.html' },
      { label: 'Public-data qualification →', href: '/qualification.html' },
    ],
  },
  smes: {
    title: 'SMES Storage Study — Scope',
    subtitle: 'Magnetic storage for smoothing a 20 MW load, comparing magnet, converter, cooling, and replacement costs against supercapacitors.',
    solves: 'The deck re-presents §1–8 and adds no new model. The Explorer connects causal load filtering, magnetic energy and pressure, current-window sizing, converter rating, and fixed-shape twenty-year cost sensitivities. Recorded optimized duties remain separate from those sensitivities.',
    verification: 'The slide formulas are pure functions, unit-tested. Source-controller trace metrics are checked against the recorded duties. Field benchmarks, empirical cost fitting, grid constraints, and numerical checks are separate evidence: Green–Strauss is a 34-magnet cost fit, not experimental validation of this design. Published coil field comparisons cover a 1 GWh coil and a blind 5 MJ case.',
    omits: 'The 1.2 s beat is the trace’s assumption. Published traces swing more slowly, and slower swings need more energy. The ERCOT limit was proposed on 19 June 2026 and is not adopted in this study’s source record. The converter is not a fixed minimum: a larger s_min shrinks it. The built-magnet sample is mostly one-off detector magnets with no series-built power magnet. Win shares are shares of assumed ranges, not probabilities. 27 of 36 wins at the 5% quantile need more than 2,600 MJ, beyond the largest magnet in the cost data; in-range samples win 1.9%. Most wins need over 10 kA, where the model has no test data. Cycling-loss ratios use a generic solenoid with single-strip loss. τ_c of 17–168 s is a scaling, not a FiQuS result or a coil test. The shield pathway has no model of the larger coil, and discharging weakens the shield during a solar storm. Existing cryoplant savings are qualitative; the outlined slice is not subtracted. No site tariffs, vendor quotes, or measured full-coil cycling and protection transients are supplied.',
    calibration: 'The four Slide 7 measurements: installed magnet and cryostat quote; multi-MW supercapacitor quote; converter quote; shallow-cycle EDLC cell test. Add a measured load trace and the rule text, full-coil AC-loss calorimetry, and cryogenic structural fatigue measurements.',
    links: [{label: 'Economics, equations & all 20 sources →', href: '/smes.html#sources'}, {label: 'Radiation shield, single-coil quench & built history →', href: '/smes.html#uses'}],
  },
  antares: {
    title: 'Antares Microreactor — Scope',
    subtitle: 'Exploratory cutaway study built from public Antares descriptions to learn heat-pipe microreactor and SiC materials engineering.',
    solves: 'Guided heat-path anatomy, a schematic charged/neutral particle comparison, and recorded classical molecular-dynamics snapshots of β-SiC (LAMMPS / Erhart–Albe).',
    verification: 'Recorded MD trajectories are preserved alongside literature Green–Kubo benchmarks; cutaway and beam diagrams explain physical roles.',
    omits: 'Not Antares hardware specifications. These finite-cell, finite-duration records give lower conductivity than the cited bulk benchmarks. Cell size, sampling duration, and model choice remain unresolved contributors.',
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

  let backdrop: HTMLDialogElement | null = null;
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

    backdrop = doc.createElement('dialog');
    backdrop.className = 'ap-scope-backdrop';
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
      if (backdrop && !backdrop.open) {
        backdrop.showModal();
        closeBtn.focus();
      }
    };
    const close = () => {
      backdrop?.close();
    };
    backdrop.addEventListener('close', () => {
      trigger.focus();
    });
    backdrop.addEventListener('keydown', (e) => {
      if (e.key !== 'Tab' || !backdrop) return;
      const focusables = [...backdrop.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])')];
      if (!focusables.length) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (e.shiftKey && doc.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && doc.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    });
    trigger.addEventListener('click', open);
    closeBtn.addEventListener('click', close);
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) close();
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
