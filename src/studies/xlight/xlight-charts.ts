import type {
  MirrorResponseRow,
  ScannerSweepSummary,
  SubstrateKey,
  XLightEvaluation,
} from './xlight-model.js';
import { STREHL_LIMIT } from './xlight-model.js';

export type SchematicSubsystemId = 'injector' | 'linac' | 'undulator' | 'splitter' | 'switchyard';

const SVG_NS = 'http://www.w3.org/2000/svg';

function svgEl<K extends keyof SVGElementTagNameMap>(
  tag: K,
  attrs: Record<string, string | number>,
  text?: string,
): SVGElementTagNameMap[K] {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    el.setAttribute(k, String(v));
  }
  if (text !== undefined) el.textContent = text;
  return el;
}

export function fmtMusd(val: number): string {
  const abs = Math.abs(val);
  if (abs >= 1000) {
    return `${val < 0 ? '−' : ''}$${(abs / 1000).toFixed(2)}B`;
  }
  return `${val < 0 ? '−' : ''}$${Math.round(abs).toLocaleString('en-US')}M`;
}

export function fmtMusdExact(val: number): string {
  return `$${Math.round(val).toLocaleString('en-US')}M`;
}

/**
 * Interactive 15-Year Fab TCO vs Scanner Count (N = 1..20) crossover chart.
 */
export function renderTcoCurveSvg(
  host: HTMLElement,
  sweep: ScannerSweepSummary,
  currentN: number,
  onSelectN: (n: number) => void,
): void {
  const W = 680;
  const H = 310;
  const padL = 66;
  const padR = 24;
  const padT = 26;
  const padB = 44;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  const maxYRaw = Math.max(
    ...sweep.points.flatMap((p) => [p.lppTotalMusd, p.erlTotalMusd, p.erlHwMusd]),
    100,
  );
  const niceStep = maxYRaw > 5000 ? 2000 : maxYRaw > 2500 ? 1000 : maxYRaw > 1000 ? 500 : 250;
  const maxY = Math.ceil((maxYRaw * 1.08) / niceStep) * niceStep;

  const xOf = (n: number) => padL + ((n - 1) / 19) * plotW;
  const yOf = (musd: number) => padT + plotH - (musd / maxY) * plotH;

  const svg = svgEl('svg', {
    viewBox: `0 0 ${W} ${H}`,
    role: 'img',
    'aria-label': '15-year fab total cost of ownership versus scanner count from 1 to 20 scanners',
    class: 'xl-chart-svg',
  });

  // Shaded optics ceiling zone (N where Cryo-Si 10 deg splitter drops below Strehl 0.80)
  if (sweep.opticsCeilingN !== null && sweep.opticsCeilingN < 20) {
    const xStart = xOf(sweep.opticsCeilingN + 0.5);
    svg.append(
      svgEl('rect', {
        x: xStart,
        y: padT,
        width: padL + plotW - xStart,
        height: plotH,
        fill: 'rgba(217, 107, 98, 0.09)',
      }),
      svgEl(
        'text',
        {
          x: padL + plotW - 6,
          y: padT + 14,
          'text-anchor': 'end',
          class: 'xl-svg-warn',
        },
        'Strehl < 0.80 (split ERL module)',
      ),
    );
  }

  // Horizontal grid lines & Y axis labels
  const ticks = 4;
  for (let i = 0; i <= ticks; i++) {
    const val = (maxY * i) / ticks;
    const y = yOf(val);
    svg.append(
      svgEl('line', {
        x1: padL,
        y1: y,
        x2: padL + plotW,
        y2: y,
        stroke: i === 0 ? '#343842' : '#1e2128',
        'stroke-width': 1,
      }),
      svgEl(
        'text',
        {
          x: padL - 10,
          y: y + 4,
          'text-anchor': 'end',
          class: 'xl-svg-axis',
        },
        val >= 1000 ? `$${(val / 1000).toFixed(1)}B` : `$${Math.round(val)}M`,
      ),
    );
  }

  // X axis labels
  for (const n of [1, 4, 8, 10, 12, 16, 20]) {
    const x = xOf(n);
    svg.append(
      svgEl('line', { x1: x, y1: padT + plotH, x2: x, y2: padT + plotH + 5, stroke: '#343842' }),
      svgEl('text', { x, y: padT + plotH + 20, 'text-anchor': 'middle', class: 'xl-svg-axis' }, String(n)),
    );
  }
  svg.append(
    svgEl(
      'text',
      { x: padL + plotW / 2, y: H - 6, 'text-anchor': 'middle', class: 'xl-svg-axis-title' },
      'Fab EUV scanner count (N) — click any point to inspect',
    ),
  );

  const pathOf = (getter: (p: (typeof sweep.points)[number]) => number) =>
    sweep.points.map((p, i) => `${i === 0 ? 'M' : 'L'}${xOf(p.nScanners).toFixed(1)},${yOf(getter(p)).toFixed(1)}`).join(' ');

  // Curves
  svg.append(
    svgEl('path', {
      d: pathOf((p) => p.lppTotalMusd),
      fill: 'none',
      stroke: '#e8924a',
      'stroke-width': 2.6,
    }),
    svgEl('path', {
      d: pathOf((p) => p.erlHwMusd),
      fill: 'none',
      stroke: '#74c2d4',
      'stroke-width': 2,
      'stroke-dasharray': '6 5',
    }),
    svgEl('path', {
      d: pathOf((p) => p.erlTotalMusd),
      fill: 'none',
      stroke: '#f074aa',
      'stroke-width': 2.8,
    }),
  );

  // Crossover vertical indicator if exists
  if (sweep.totalBreakevenN !== null) {
    const cx = xOf(sweep.totalBreakevenN);
    svg.append(
      svgEl('line', {
        x1: cx,
        y1: padT,
        x2: cx,
        y2: padT + plotH,
        stroke: '#5fd6a0',
        'stroke-width': 1.2,
        'stroke-dasharray': '3 4',
      }),
      svgEl(
        'text',
        {
          x: Math.min(cx + 6, padL + plotW - 110),
          y: padT + 14,
          class: 'xl-svg-good',
        },
        `ERL wins ≥ N=${sweep.totalBreakevenN}`,
      ),
    );
  }

  // Active scanner count cursor
  const active = sweep.points[currentN - 1];
  if (active) {
    const ax = xOf(active.nScanners);
    svg.append(
      svgEl('line', {
        x1: ax,
        y1: padT,
        x2: ax,
        y2: padT + plotH,
        stroke: 'rgba(236,236,231,0.35)',
        'stroke-width': 1,
      }),
      svgEl('circle', { cx: ax, cy: yOf(active.lppTotalMusd), r: 5, fill: '#e8924a', stroke: '#0a0b0d', 'stroke-width': 2 }),
      svgEl('circle', { cx: ax, cy: yOf(active.erlTotalMusd), r: 5.5, fill: '#f074aa', stroke: '#0a0b0d', 'stroke-width': 2 }),
      svgEl('circle', { cx: ax, cy: yOf(active.erlHwMusd), r: 4.5, fill: '#74c2d4', stroke: '#0a0b0d', 'stroke-width': 2 }),
    );
  }

  // Interactive click columns for N = 1..20
  const colW = plotW / 19;
  for (const p of sweep.points) {
    const hit = svgEl('rect', {
      x: Math.max(padL, xOf(p.nScanners) - colW / 2),
      y: padT,
      width: colW,
      height: plotH,
      fill: 'transparent',
      class: 'xl-hit-col',
    });
    const title = svgEl('title', {}, `N=${p.nScanners}: LPP ${fmtMusd(p.lppTotalMusd)}, ERL ${fmtMusd(p.erlTotalMusd)}`);
    hit.append(title);
    hit.addEventListener('click', () => onSelectN(p.nScanners));
    svg.append(hit);
  }

  host.replaceChildren(svg);
}

/**
 * Interactive 2-Pass SRF-ERL → Undulator → Cryo-Si Switchyard → N Scanners architecture schematic.
 */
export function renderErlSchematicSvg(
  host: HTMLElement,
  evaluation: XLightEvaluation,
  selected: SchematicSubsystemId,
  onSelect: (id: SchematicSubsystemId) => void,
): void {
  const W = 880;
  const H = 370;
  const svg = svgEl('svg', {
    viewBox: `0 0 ${W} ${H}`,
    role: 'img',
    'aria-label': 'Interactive 2-pass superconducting Energy-Recovery-Linac EUV Free-Electron Laser architecture schematic',
    class: 'xl-schematic-svg',
  });

  const isRedundant = evaluation.redundantInjector;
  const isNb3Sn = evaluation.state.cavity === 'Nb3Sn';
  const linacColor = isNb3Sn ? '#5fd6a0' : '#74c2d4';
  const beamColor = evaluation.state.wavelengthNm === 6.7 ? '#a690ff' : '#f074aa';
  const splitterColor = evaluation.diffractionLimited ? '#5fd6a0' : '#d96b62';

  const makeInteractive = (id: SchematicSubsystemId, label: string, group: SVGGElement) => {
    group.setAttribute('tabindex', '0');
    group.setAttribute('role', 'button');
    group.setAttribute('aria-label', label);
    group.setAttribute('aria-pressed', String(selected === id));
    group.setAttribute('class', selected === id ? 'xl-node is-selected' : 'xl-node');
    group.addEventListener('click', () => onSelect(id));
    group.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        onSelect(id);
      }
    });
    return group;
  };

  // Racetrack recirculation beamlines (2-pass ERL)
  svg.append(
    svgEl('path', {
      d: 'M215 245 C120 245 120 102 225 102 L510 102 C585 102 585 245 505 245',
      fill: 'none',
      stroke: '#3c4957',
      'stroke-width': 3.5,
    }),
    svgEl('path', {
      d: 'M215 245 C152 245 152 135 235 135 L495 135 C552 135 552 245 495 245',
      fill: 'none',
      stroke: linacColor,
      'stroke-width': 2,
      'stroke-dasharray': '7 6',
      opacity: 0.7,
    }),
    svgEl('text', { x: 145, y: 88, class: 'xl-svg-micro' }, '2-pass recirculation arcs'),
    svgEl('text', { x: 356, y: 128, 'text-anchor': 'middle', class: 'xl-svg-micro' }, 'Energy recovery return → beam dump'),
  );

  // 1. Injector node (Primary + Hot-Spare)
  const gInj = makeInteractive('injector', 'Inspect photocathode injector subsystem', svgEl('g', {}));
  gInj.append(
    svgEl('rect', {
      x: 24,
      y: 222,
      width: 118,
      height: 44,
      rx: 6,
      fill: '#14171d',
      stroke: selected === 'injector' ? '#f074aa' : '#74c2d4',
      'stroke-width': selected === 'injector' ? 2.4 : 1.5,
    }),
    svgEl('text', { x: 83, y: 242, 'text-anchor': 'middle', class: 'xl-svg-label' }, 'Primary Injector'),
    svgEl('text', { x: 83, y: 257, 'text-anchor': 'middle', class: 'xl-svg-sub' }, '10 MeV DC/SRF gun'),
    svgEl('path', { d: 'M142 244 H215', fill: 'none', stroke: '#74c2d4', 'stroke-width': 2.5 }),
  );
  // Hot-spare injector
  gInj.append(
    svgEl('rect', {
      x: 24,
      y: 282,
      width: 118,
      height: 44,
      rx: 6,
      fill: isRedundant ? 'rgba(240, 116, 170, 0.14)' : '#101216',
      stroke: isRedundant ? '#f074aa' : '#343842',
      'stroke-width': isRedundant ? 2 : 1.2,
      'stroke-dasharray': isRedundant ? 'none' : '4 4',
    }),
    svgEl(
      'text',
      { x: 83, y: 302, 'text-anchor': 'middle', class: isRedundant ? 'xl-svg-label' : 'xl-svg-muted' },
      isRedundant ? 'Hot-Spare Injector' : 'No Hot-Spare',
    ),
    svgEl(
      'text',
      { x: 83, y: 317, 'text-anchor': 'middle', class: 'xl-svg-sub' },
      isRedundant ? 'Active (>93% avail.)' : 'Single-point risk',
    ),
    svgEl('path', {
      d: 'M142 304 C174 304 176 244 215 244',
      fill: 'none',
      stroke: isRedundant ? '#f074aa' : '#2d313a',
      'stroke-width': isRedundant ? 2 : 1.2,
      'stroke-dasharray': isRedundant ? 'none' : '4 4',
    }),
  );
  svg.append(gInj);

  // 2. SRF 2-Pass Linac Cryomodule
  const gLinac = makeInteractive('linac', 'Inspect SRF cryomodule linac subsystem', svgEl('g', {}));
  gLinac.append(
    svgEl('rect', {
      x: 215,
      y: 208,
      width: 290,
      height: 74,
      rx: 10,
      fill: '#131820',
      stroke: selected === 'linac' ? '#f074aa' : linacColor,
      'stroke-width': selected === 'linac' ? 2.4 : 1.8,
    }),
  );
  // Stylized 9-cell cavity ripples
  for (let i = 0; i < 10; i++) {
    gLinac.append(
      svgEl('ellipse', {
        cx: 242 + i * 26,
        cy: 245,
        rx: 9,
        ry: 18,
        fill: 'none',
        stroke: linacColor,
        'stroke-width': 1.2,
        opacity: 0.6,
      }),
    );
  }
  gLinac.append(
    svgEl('line', { x1: 215, y1: 245, x2: 505, y2: 245, stroke: '#ecece7', 'stroke-width': 1.8, opacity: 0.8 }),
    svgEl(
      'text',
      { x: 360, y: 300, 'text-anchor': 'middle', class: 'xl-svg-label' },
      isNb3Sn ? '4.2 K Nb₃Sn 2-Pass SRF Linac' : '2.0 K Bulk Nb 2-Pass SRF Linac',
    ),
    svgEl(
      'text',
      { x: 360, y: 317, 'text-anchor': 'middle', class: 'xl-svg-sub' },
      `Cryoplant: ${evaluation.cryoWallMw.toFixed(2)} MW · Total wall-plug: ${evaluation.erlWallMw.toFixed(2)} MW`,
    ),
    // Beam dump exit
    svgEl('path', { d: 'M505 245 L550 286', fill: 'none', stroke: '#525b68', 'stroke-width': 2 }),
    svgEl('rect', { x: 548, y: 278, width: 58, height: 22, rx: 4, fill: '#121316', stroke: '#464d59' }),
    svgEl('text', { x: 577, y: 293, 'text-anchor': 'middle', class: 'xl-svg-micro' }, '10 MeV dump'),
  );
  svg.append(gLinac);

  // 3. Undulator
  const gUnd = makeInteractive('undulator', 'Inspect planar undulator and FEL subsystem', svgEl('g', {}));
  gUnd.append(
    svgEl('rect', {
      x: 266,
      y: 64,
      width: 212,
      height: 54,
      rx: 7,
      fill: '#161414',
      stroke: selected === 'undulator' ? '#f074aa' : '#d99352',
      'stroke-width': selected === 'undulator' ? 2.4 : 1.7,
    }),
  );
  for (let i = 0; i < 11; i++) {
    gUnd.append(
      svgEl('rect', { x: 278 + i * 17, y: 70, width: 10, height: 11, rx: 1, fill: '#b37039' }),
      svgEl('rect', { x: 278 + i * 17, y: 101, width: 10, height: 11, rx: 1, fill: '#b37039' }),
    );
  }
  gUnd.append(
    svgEl('path', {
      d: 'M270 91 Q285 81 300 91 T330 91 T360 91 T390 91 T420 91 T450 91 T478 91',
      fill: 'none',
      stroke: beamColor,
      'stroke-width': 2.2,
    }),
    svgEl(
      'text',
      { x: 372, y: 42, 'text-anchor': 'middle', class: 'xl-svg-label' },
      `Planar Undulator · ${evaluation.state.wavelengthNm} nm FEL`,
    ),
    svgEl(
      'text',
      { x: 372, y: 56, 'text-anchor': 'middle', class: 'xl-svg-sub' },
      `FEL source output: ${evaluation.sourcePowerKw.toFixed(1)} kW CW`,
    ),
  );
  svg.append(gUnd);

  // Coherent EUV photon beam from undulator to first cryo-Si splitter
  svg.append(
    svgEl('line', {
      x1: 478,
      y1: 91,
      x2: 616,
      y2: 91,
      stroke: beamColor,
      'stroke-width': 8,
      opacity: 0.22,
    }),
    svgEl('line', {
      x1: 478,
      y1: 91,
      x2: 616,
      y2: 91,
      stroke: beamColor,
      'stroke-width': 3,
    }),
  );

  // 4. First 123 K Cryo-Si 10 deg grazing splitter mirror
  const gSplit = makeInteractive('splitter', 'Inspect 123 K cryo-Si first grazing splitter mirror', svgEl('g', {}));
  gSplit.append(
    svgEl('rect', {
      x: 590,
      y: 52,
      width: 72,
      height: 78,
      rx: 8,
      fill: 'rgba(116, 194, 212, 0.08)',
      stroke: selected === 'splitter' ? '#f074aa' : splitterColor,
      'stroke-width': selected === 'splitter' ? 2.4 : 1.8,
    }),
    svgEl('line', {
      x1: 604,
      y1: 108,
      x2: 648,
      y2: 74,
      stroke: '#bceaf6',
      'stroke-width': 5,
      'stroke-linecap': 'round',
    }),
    svgEl('text', { x: 626, y: 32, 'text-anchor': 'middle', class: 'xl-svg-label' }, '123 K Cryo-Si M1'),
    svgEl(
      'text',
      { x: 626, y: 46, 'text-anchor': 'middle', class: evaluation.diffractionLimited ? 'xl-svg-good' : 'xl-svg-warn' },
      `S = ${evaluation.strehl.toFixed(3)} · ${Math.round(evaluation.absorbedFirstMirrorW)} W abs`,
    ),
  );
  svg.append(gSplit);

  // 5. Switchyard & N Scanners
  const gSw = makeInteractive('switchyard', 'Inspect binary switchyard and scanner IF ports', svgEl('g', {}));
  const shownBranches = Math.min(evaluation.state.nScanners, 7);
  const topY = 58;
  const botY = 278;
  for (let i = 0; i < shownBranches; i++) {
    const frac = shownBranches === 1 ? 0.5 : i / (shownBranches - 1);
    const y = topY + frac * (botY - topY);
    gSw.append(
      svgEl('path', {
        d: `M632 91 C690 91 702 ${y.toFixed(1)} 754 ${y.toFixed(1)}`,
        fill: 'none',
        stroke: beamColor,
        'stroke-width': 1.8,
        opacity: 0.78,
      }),
      svgEl('rect', {
        x: 756,
        y: y - 11,
        width: 96,
        height: 22,
        rx: 4,
        fill: '#14171d',
        stroke: selected === 'switchyard' ? '#f074aa' : '#343842',
        'stroke-width': selected === 'switchyard' ? 1.8 : 1.2,
      }),
      svgEl(
        'text',
        { x: 804, y: y + 4, 'text-anchor': 'middle', class: 'xl-svg-micro' },
        i === shownBranches - 1 && evaluation.state.nScanners > shownBranches
          ? `+${evaluation.state.nScanners - shownBranches + 1} scanners`
          : `IF #${i + 1} · ${evaluation.state.powerW} W`,
      ),
    );
  }
  gSw.append(
    svgEl(
      'text',
      { x: 804, y: 310, 'text-anchor': 'middle', class: 'xl-svg-label' },
      `${evaluation.state.nScanners} ${evaluation.state.nScanners === 1 ? 'Scanner' : 'Scanners'}`,
    ),
    svgEl(
      'text',
      { x: 804, y: 326, 'text-anchor': 'middle', class: 'xl-svg-sub' },
      `${evaluation.nGrazingMirrors} grazing + 1 normal · η = ${(evaluation.etaBeamline * 100).toFixed(1)}%`,
    ),
  );
  svg.append(gSw);

  host.replaceChildren(svg);
}

/**
 * Interactive substrate thermal-bump & Strehl comparison chart (log-scale bump height).
 */
export function renderThermalBumpSvg(
  host: HTMLElement,
  mirrors: readonly MirrorResponseRow[],
  selectedKey: SubstrateKey,
  onSelect: (key: SubstrateKey) => void,
): void {
  const W = 680;
  const H = 228;
  const padL = 136;
  const padR = 130;
  const padT = 30;
  const padB = 38;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  const minLog = -1; // 0.1 nm
  const maxLog = Math.max(4, Math.ceil(Math.log10(Math.max(...mirrors.map((m) => m.bumpPvNm), 100))));
  const xOfNm = (nm: number) => {
    const clamped = Math.max(10 ** minLog, nm);
    const frac = (Math.log10(clamped) - minLog) / (maxLog - minLog);
    return padL + Math.max(0, Math.min(1, frac)) * plotW;
  };

  const svg = svgEl('svg', {
    viewBox: `0 0 ${W} ${H}`,
    role: 'img',
    'aria-label': 'Log-scale peak-to-valley thermal bump height comparison across four EUV mirror substrates',
    class: 'xl-chart-svg',
  });

  // Vertical log grid lines
  for (let exp = minLog; exp <= maxLog; exp++) {
    const x = xOfNm(10 ** exp);
    svg.append(
      svgEl('line', { x1: x, y1: padT, x2: x, y2: padT + plotH, stroke: '#22262e', 'stroke-width': 1 }),
      svgEl(
        'text',
        { x, y: padT + plotH + 18, 'text-anchor': 'middle', class: 'xl-svg-axis' },
        exp < 0 ? '0.1 nm' : `${(10 ** exp).toLocaleString('en-US')} nm`,
      ),
    );
  }
  svg.append(
    svgEl(
      'text',
      { x: padL + plotW / 2, y: H - 4, 'text-anchor': 'middle', class: 'xl-svg-axis-title' },
      'Peak-to-valley mirror thermal bump (nm, logarithmic scale)',
    ),
  );

  const rowH = plotH / mirrors.length;
  mirrors.forEach((m, idx) => {
    const yCenter = padT + (idx + 0.5) * rowH;
    const barH = Math.min(24, rowH * 0.58);
    const barEnd = xOfNm(m.bumpPvNm);
    const isCryo = m.substrateKey === 'CryoSi_123K';
    const isSelected = m.substrateKey === selectedKey;
    const fill = m.diffractionLimited ? '#5fd6a0' : isCryo ? '#e8924a' : '#d96b62';

    const g = svgEl('g', {
      class: isSelected ? 'xl-node is-selected' : 'xl-node',
      tabindex: 0,
      role: 'button',
      'aria-label': `${m.material}: bump ${m.bumpPvNm.toFixed(2)} nm, Strehl ${m.strehl.toFixed(3)}`,
    });
    g.addEventListener('click', () => onSelect(m.substrateKey));
    g.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        onSelect(m.substrateKey);
      }
    });

    if (isSelected) {
      g.append(
        svgEl('rect', {
          x: 4,
          y: yCenter - rowH * 0.45,
          width: W - 8,
          height: rowH * 0.9,
          rx: 4,
          fill: 'rgba(240, 116, 170, 0.08)',
          stroke: 'rgba(240, 116, 170, 0.35)',
        }),
      );
    }

    g.append(
      svgEl('text', { x: padL - 12, y: yCenter + 4, 'text-anchor': 'end', class: 'xl-svg-label' }, m.material),
      svgEl('rect', {
        x: padL,
        y: yCenter - barH / 2,
        width: Math.max(3, barEnd - padL),
        height: barH,
        rx: 3,
        fill,
        opacity: isSelected ? 0.95 : 0.78,
      }),
      svgEl(
        'text',
        {
          x: Math.min(barEnd + 8, padL + plotW + 8),
          y: yCenter + 4,
          class: m.diffractionLimited ? 'xl-svg-good' : 'xl-svg-warn',
        },
        `${m.bumpPvNm < 10 ? m.bumpPvNm.toFixed(2) : Math.round(m.bumpPvNm).toLocaleString('en-US')} nm · S=${m.strehl.toFixed(3)}`,
      ),
    );
    svg.append(g);
  });

  host.replaceChildren(svg);
}

/**
 * Interactive 123 K Cryo-Si 10° Grazing Splitter Strehl Ratio vs Scanner Count (N = 1..20).
 */
export function renderStrehlCeilingSvg(
  host: HTMLElement,
  sweep: ScannerSweepSummary,
  currentN: number,
  onSelectN: (n: number) => void,
): void {
  const W = 680;
  const H = 225;
  const padL = 56;
  const padR = 24;
  const padT = 22;
  const padB = 42;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  const xOf = (n: number) => padL + ((n - 1) / 19) * plotW;
  const yOf = (s: number) => padT + plotH - Math.max(0, Math.min(1, s)) * plotH;

  const svg = svgEl('svg', {
    viewBox: `0 0 ${W} ${H}`,
    role: 'img',
    'aria-label': 'Cryo-Si 123 K first grazing splitter Strehl ratio versus scanner count from 1 to 20',
    class: 'xl-chart-svg',
  });

  // Pass / Fail regions around Maréchal 0.80 limit
  const yLimit = yOf(STREHL_LIMIT);
  svg.append(
    svgEl('rect', { x: padL, y: padT, width: plotW, height: yLimit - padT, fill: 'rgba(95, 214, 160, 0.06)' }),
    svgEl('rect', { x: padL, y: yLimit, width: plotW, height: padT + plotH - yLimit, fill: 'rgba(217, 107, 98, 0.07)' }),
  );

  for (const tick of [0, 0.25, 0.5, 0.8, 1.0]) {
    const y = yOf(tick);
    const isLimit = tick === STREHL_LIMIT;
    svg.append(
      svgEl('line', {
        x1: padL,
        y1: y,
        x2: padL + plotW,
        y2: y,
        stroke: isLimit ? '#d96b62' : '#20242c',
        'stroke-width': isLimit ? 1.5 : 1,
        'stroke-dasharray': isLimit ? '6 4' : 'none',
      }),
      svgEl(
        'text',
        { x: padL - 8, y: y + 4, 'text-anchor': 'end', class: isLimit ? 'xl-svg-warn' : 'xl-svg-axis' },
        tick.toFixed(2),
      ),
    );
  }

  svg.append(
    svgEl('text', { x: padL + 8, y: yLimit - 6, class: 'xl-svg-warn' }, 'Maréchal diffraction limit (S = 0.80)'),
  );

  for (const n of [1, 4, 8, 10, 12, 16, 20]) {
    const x = xOf(n);
    svg.append(
      svgEl('text', { x, y: padT + plotH + 18, 'text-anchor': 'middle', class: 'xl-svg-axis' }, String(n)),
    );
  }
  svg.append(
    svgEl(
      'text',
      { x: padL + plotW / 2, y: H - 5, 'text-anchor': 'middle', class: 'xl-svg-axis-title' },
      'Fab EUV scanner count (N) — Cryo-Si (123 K) 10° grazing first splitter',
    ),
  );

  const d = sweep.points
    .map((p, i) => `${i === 0 ? 'M' : 'L'}${xOf(p.nScanners).toFixed(1)},${yOf(p.strehl).toFixed(1)}`)
    .join(' ');
  svg.append(svgEl('path', { d, fill: 'none', stroke: '#74c2d4', 'stroke-width': 2.6 }));

  for (const p of sweep.points) {
    const isCurrent = p.nScanners === currentN;
    const dot = svgEl('circle', {
      cx: xOf(p.nScanners),
      cy: yOf(p.strehl),
      r: isCurrent ? 5.5 : 3,
      fill: p.strehl >= STREHL_LIMIT ? '#5fd6a0' : '#d96b62',
      stroke: isCurrent ? '#ecece7' : '#0a0b0d',
      'stroke-width': isCurrent ? 2 : 1,
      class: 'xl-hit-col',
    });
    dot.append(
      svgEl(
        'title',
        {},
        `N=${p.nScanners}: Strehl ${p.strehl.toFixed(3)} (${Math.round(p.absorbedFirstMirrorW)} W absorbed)`,
      ),
    );
    dot.addEventListener('click', () => onSelectN(p.nScanners));
    svg.append(dot);
  }

  host.replaceChildren(svg);
}
