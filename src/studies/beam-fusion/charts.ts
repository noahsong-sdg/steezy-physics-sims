/**
 * Interactive SVG charts & technical diagrams for Vala et al. (2025) Figs. 2, 5–20
 * plus the Global Beam-Driven Neutron-Source Frontier chart (10^10 -> 10^18 n/s).
 * Strictly uses var(--ap-sans) / monospace per tests/platform/typography.test.ts.
 */
import {
  FIG5_SOLENOID_SWEEP,
  FIG6_MW_POWER_SWEEP,
  FIG7_GAS_FLOW_SWEEP,
  FIGS10_11_BEAM_PROFILE,
  FIGS12_13_EMITTANCE,
  FIG15_STATIONARY_ENERGY,
  FIG16_STATIONARY_CURRENT,
  FIG19_ROTATING_ENERGY,
  FIG20_ROTATING_CURRENT,
  type NamedSeries,
  type XYPoint,
} from './ipr-data.js';
import {FRONTIER_FACILITIES} from './sota-alternatives.js';
import type {ChartId} from './chapters.js';
import {thickTargetFusionProbability, type AcceleratorOperatingPoint} from './ipr-physics.js';
import {E_CHARGE} from '../marathon/reference/physics.js';

interface PlotOptions {
  title: string;
  xLabel: string;
  yLabel: string;
  series: readonly NamedSeries[];
  xFormat?: (v: number) => string;
  yFormat?: (v: number) => string;
  liveMarker?: {x: number; y: number; label: string};
  caption?: string;
}

function fmtSci(v: number): string {
  if (v === 0) return '0';
  const exp = Math.floor(Math.log10(Math.abs(v)));
  if (Math.abs(exp) <= 2) return v.toFixed(exp < 0 ? 1 : 0);
  const mant = v / Math.pow(10, exp);
  return `${mant.toFixed(1)}e${exp}`;
}

function renderLineChart(opts: PlotOptions): string {
  const W = 440, H = 228;
  const padL = 56, padR = 16, padT = 26, padB = 40;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  const allPts: XYPoint[] = opts.series.flatMap(s => [...s.points]);
  if (opts.liveMarker) allPts.push({x: opts.liveMarker.x, y: opts.liveMarker.y});
  const minX = Math.min(...allPts.map(p => p.x));
  let maxX = Math.max(...allPts.map(p => p.x));
  const minY = Math.min(0, ...allPts.map(p => p.y));
  let maxY = Math.max(...allPts.map(p => p.y));
  if (maxX <= minX) maxX = minX + 1;
  if (maxY <= minY) maxY = minY + 1;
  const spanY = maxY - minY;
  maxY += spanY * 0.08;

  const sx = (x: number) => padL + ((x - minX) / (maxX - minX)) * plotW;
  const sy = (y: number) => padT + plotH - ((y - minY) / (maxY - minY)) * plotH;
  const xFmt = opts.xFormat ?? (v => String(Math.round(v)));
  const yFmt = opts.yFormat ?? fmtSci;

  const gridLines: string[] = [];
  for (let i = 0; i <= 4; i++) {
    const gy = padT + (plotH * i) / 4;
    const val = maxY - ((maxY - minY) * i) / 4;
    gridLines.push(
      `<line x1="${padL}" y1="${gy.toFixed(1)}" x2="${W - padR}" y2="${gy.toFixed(1)}" stroke="rgba(148,163,184,0.16)" stroke-dasharray="3 3"/>`,
      `<text x="${padL - 8}" y="${(gy + 3.5).toFixed(1)}" text-anchor="end" fill="#94a3b8" font-size="10">${yFmt(val)}</text>`,
    );
  }
  for (let i = 0; i <= 4; i++) {
    const gx = padL + (plotW * i) / 4;
    const val = minX + ((maxX - minX) * i) / 4;
    gridLines.push(
      `<line x1="${gx.toFixed(1)}" y1="${padT}" x2="${gx.toFixed(1)}" y2="${H - padB}" stroke="rgba(148,163,184,0.10)"/>`,
      `<text x="${gx.toFixed(1)}" y="${H - padB + 15}" text-anchor="middle" fill="#94a3b8" font-size="10">${xFmt(val)}</text>`,
    );
  }

  const paths = opts.series.map(s => {
    const d = s.points.map((p, idx) => `${idx === 0 ? 'M' : 'L'}${sx(p.x).toFixed(1)},${sy(p.y).toFixed(1)}`).join(' ');
    const dots = s.points.map(p => `<circle cx="${sx(p.x).toFixed(1)}" cy="${sy(p.y).toFixed(1)}" r="2.8" fill="${s.color}"/>`).join('');
    return `<path d="${d}" fill="none" stroke="${s.color}" stroke-width="2"/>${dots}`;
  }).join('');

  const legend = opts.series.map((s, idx) => {
    const lx = padL + idx * 82;
    return `<g transform="translate(${lx},13)"><rect width="10" height="3" y="-3" fill="${s.color}" rx="1"/><text x="14" y="0" fill="#cbd5e1" font-size="10">${s.label}</text></g>`;
  }).join('');

  const liveSvg = opts.liveMarker
    ? `<g>
        <circle cx="${sx(opts.liveMarker.x).toFixed(1)}" cy="${sy(opts.liveMarker.y).toFixed(1)}" r="6" fill="none" stroke="#fde047" stroke-width="2"/>
        <circle cx="${sx(opts.liveMarker.x).toFixed(1)}" cy="${sy(opts.liveMarker.y).toFixed(1)}" r="2.6" fill="#fde047"/>
      </g>`
    : '';

  return `
    <div class="bf-chart-card">
      <div class="bf-chart-title">${opts.title}</div>
      <svg viewBox="0 0 ${W} ${H}" class="bf-chart-svg" role="img" aria-label="${opts.title}">
        ${gridLines.join('')}
        <line x1="${padL}" y1="${padT}" x2="${padL}" y2="${H - padB}" stroke="#475569"/>
        <line x1="${padL}" y1="${H - padB}" x2="${W - padR}" y2="${H - padB}" stroke="#475569"/>
        ${paths}
        ${liveSvg}
        ${legend}
        <text x="${padL + plotW / 2}" y="${H - 6}" text-anchor="middle" fill="#cbd5e1" font-size="10.5">${opts.xLabel}</text>
        <text x="13" y="${padT + plotH / 2}" text-anchor="middle" fill="#cbd5e1" font-size="10.5" transform="rotate(-90 13 ${padT + plotH / 2})">${opts.yLabel}</text>
      </svg>
      ${opts.caption ? `<p class="bf-chart-caption">${opts.caption}</p>` : ''}
    </div>
  `;
}

function renderEmittanceCard(): string {
  const W = 440, H = 196;
  const drawEllipse = (cx: number, cy: number, title: string, e: (typeof FIGS12_13_EMITTANCE)[number], color: string) => {
    const rx = 56, ry = 18, rot = -34;
    return `
      <g transform="translate(${cx},${cy})">
        <line x1="-82" y1="0" x2="82" y2="0" stroke="rgba(148,163,184,0.3)"/>
        <line x1="0" y1="-64" x2="0" y2="64" stroke="rgba(148,163,184,0.3)"/>
        <ellipse rx="${rx}" ry="${ry}" transform="rotate(${rot})" fill="${color}" fill-opacity="0.22" stroke="${color}" stroke-width="2"/>
        <ellipse rx="${rx * 0.65}" ry="${ry * 0.65}" transform="rotate(${rot})" fill="${color}" fill-opacity="0.32" stroke="none"/>
        <text y="-70" text-anchor="middle" fill="#e2e8f0" font-size="11" font-weight="600">${title}</text>
        <text y="78" text-anchor="middle" fill="#94a3b8" font-size="9.5">εₙ = ${e.rmsNormEmitPiMmMrad} π·mm·mrad · α = ${e.alpha} · β = ${e.beta}</text>
      </g>
    `;
  };
  return `
    <div class="bf-chart-card">
      <div class="bf-chart-title">Measured Slit-Wire Phase Space &amp; Optimized Spot (Figs. 10–13)</div>
      <svg viewBox="0 0 ${W} ${H}" class="bf-chart-svg" role="img" aria-label="Measured horizontal and vertical phase-space emittance ellipses">
        ${drawEllipse(112, 98, 'Horizontal X–X′', FIGS12_13_EMITTANCE[0], '#38bdf8')}
        ${drawEllipse(328, 98, 'Vertical Y–Y′', FIGS12_13_EMITTANCE[1], '#f472b6')}
      </svg>
      <p class="bf-chart-caption">Positive x–x′ tilt (α &lt; 0) shows a diverging pure D⁺ beam exiting the 90° analyzer; optimized 9.6 mA Gaussian FWHM is ${FIGS10_11_BEAM_PROFILE.x.fwhmMM.toFixed(2)} mm (X) × ${FIGS10_11_BEAM_PROFILE.y.fwhmMM.toFixed(2)} mm (Y), full width ${FIGS10_11_BEAM_PROFILE.x.reportedWidthMM} × ${FIGS10_11_BEAM_PROFILE.y.reportedWidthMM} mm.</p>
    </div>
  `;
}

/** Interactive Fig. 2 Control System Architecture (clickable nodes highlight 3D subsystems). */
export function renderControlArchitectureSvg(): string {
  return `
    <div class="bf-chart-card">
      <div class="bf-chart-title">Fig. 2 · 3-Potential Control &amp; Optical-Fiber Topology (Click Nodes to Focus 3D)</div>
      <svg viewBox="0 0 440 232" class="bf-chart-svg" role="img" aria-label="Three-potential control system architecture">
        <!-- Control Room Box -->
        <rect x="82" y="6" width="276" height="44" rx="6" fill="rgba(56,189,248,0.08)" stroke="rgba(56,189,248,0.45)"/>
        <text x="220" y="21" text-anchor="middle" fill="#7dd3fc" font-size="9.5" font-weight="700">CONTROL ROOM PC (TCP/IP)</text>
        <text x="220" y="38" text-anchor="middle" fill="#e2e8f0" font-size="9.5">ECR GUI  ·  Cosy Lab Beamline GUI  ·  Archive DB</text>
        <line x1="316" y1="50" x2="316" y2="72" stroke="#38bdf8" stroke-width="1.8"/>

        <!-- HV Deck Box (+300 kV) -->
        <rect x="8" y="72" width="196" height="152" rx="7" fill="rgba(249,115,22,0.09)" stroke="rgba(249,115,22,0.55)"/>
        <text x="106" y="88" text-anchor="middle" fill="#fdba74" font-size="9.5" font-weight="700">HV DECK (+300 kV FLOATING)</text>
        <g class="bf-svg-link" data-focus-3d="control-system">
          <rect x="20" y="96" width="172" height="22" rx="4" fill="#1e293b" stroke="#fb923c"/>
          <text x="106" y="110" text-anchor="middle" fill="#f8fafc" font-size="9">Ethernet Switch · NI CompactRIO</text>
        </g>
        <g class="bf-svg-link" data-focus-3d="ecris">
          <rect x="20" y="124" width="82" height="24" rx="4" fill="#1e293b" stroke="#94a3b8"/>
          <text x="61" y="139" text-anchor="middle" fill="#e2e8f0" font-size="8.5">ECRIS + Interlocks</text>
        </g>
        <g class="bf-svg-link" data-focus-3d="lebt-quads">
          <rect x="110" y="124" width="82" height="24" rx="4" fill="#1e293b" stroke="#94a3b8"/>
          <text x="151" y="139" text-anchor="middle" fill="#e2e8f0" font-size="8.5">Sigmaphi LEBT PS</text>
        </g>
        <g class="bf-svg-link" data-focus-3d="lebt-bds">
          <rect x="20" y="154" width="82" height="24" rx="4" fill="#1e293b" stroke="#94a3b8"/>
          <text x="61" y="169" text-anchor="middle" fill="#e2e8f0" font-size="8.5">FC Motion / Bias</text>
        </g>
        <g class="bf-svg-link" data-focus-3d="vacuum-system">
          <rect x="110" y="154" width="82" height="24" rx="4" fill="#1e293b" stroke="#2dd4bf"/>
          <text x="151" y="169" text-anchor="middle" fill="#e2e8f0" font-size="8.5">LEBT TMP Vacuum</text>
        </g>
        <rect x="20" y="186" width="172" height="26" rx="4" fill="rgba(15,23,42,0.8)" stroke="rgba(148,163,184,0.3)"/>
        <text x="106" y="202" text-anchor="middle" fill="#94a3b8" font-size="8.5">JXC918 Controllers · Serial Device Server</text>

        <!-- OPTICAL FIBER BRIDGE -->
        <line x1="204" y1="107" x2="238" y2="107" stroke="#fde047" stroke-width="3.5"/>
        <g class="bf-svg-link" data-focus-3d="control-system">
          <rect x="205" y="94" width="32" height="26" rx="4" fill="#422006" stroke="#facc15"/>
          <text x="221" y="105" text-anchor="middle" fill="#fef08a" font-size="7.5" font-weight="700">FIBER</text>
          <text x="221" y="115" text-anchor="middle" fill="#fde047" font-size="7">300 kV</text>
        </g>

        <!-- Ground Potential Box (0 V) -->
        <rect x="238" y="72" width="194" height="152" rx="7" fill="rgba(59,130,246,0.09)" stroke="rgba(59,130,246,0.55)"/>
        <text x="335" y="88" text-anchor="middle" fill="#93c5fd" font-size="9.5" font-weight="700">HALL GROUND (0 V EARTH)</text>
        <g class="bf-svg-link" data-focus-3d="control-system">
          <rect x="250" y="96" width="170" height="22" rx="4" fill="#1e293b" stroke="#60a5fa"/>
          <text x="335" y="110" text-anchor="middle" fill="#f8fafc" font-size="9">Ethernet Switch · NI CompactRIO</text>
        </g>
        <g class="bf-svg-link" data-focus-3d="mebt-quads">
          <rect x="250" y="124" width="81" height="24" rx="4" fill="#1e293b" stroke="#94a3b8"/>
          <text x="290" y="139" text-anchor="middle" fill="#e2e8f0" font-size="8.5">Sigmaphi MEBT PS</text>
        </g>
        <g class="bf-svg-link" data-focus-3d="mebt-bds">
          <rect x="339" y="124" width="81" height="24" rx="4" fill="#1e293b" stroke="#94a3b8"/>
          <text x="379" y="139" text-anchor="middle" fill="#e2e8f0" font-size="8.5">NPCT + Gate Valves</text>
        </g>
        <g class="bf-svg-link" data-focus-3d="hvps">
          <rect x="250" y="154" width="81" height="24" rx="4" fill="#1e293b" stroke="#fb7185"/>
          <text x="290" y="169" text-anchor="middle" fill="#e2e8f0" font-size="8.5">300 kV HVPS RS232</text>
        </g>
        <g class="bf-svg-link" data-focus-3d="vacuum-system">
          <rect x="339" y="154" width="81" height="24" rx="4" fill="#1e293b" stroke="#2dd4bf"/>
          <text x="379" y="169" text-anchor="middle" fill="#e2e8f0" font-size="8.5">MEBT TMP Vacuum</text>
        </g>
        <rect x="250" y="186" width="170" height="26" rx="4" fill="rgba(15,23,42,0.8)" stroke="rgba(148,163,184,0.3)"/>
        <text x="335" y="202" text-anchor="middle" fill="#94a3b8" font-size="8.5">JXC918 · System / Signal / Redundant &lt; 1 Ω</text>
      </svg>
    </div>
  `;
}

/** Log-scale Global Accelerator Neutron-Source Frontier Chart (10^10 -> 10^18 n/s). */
export function renderFrontierChart(): string {
  const W = 440, H = 224;
  const padL = 132, padR = 24, padT = 22, padB = 34;
  const plotW = W - padL - padR;
  const minLog = 10, maxLog = 18;
  const rowH = (H - padT - padB) / FRONTIER_FACILITIES.length;

  const grid: string[] = [];
  for (let exp = 10; exp <= 18; exp += 2) {
    const gx = padL + ((exp - minLog) / (maxLog - minLog)) * plotW;
    grid.push(
      `<line x1="${gx.toFixed(1)}" y1="${padT}" x2="${gx.toFixed(1)}" y2="${H - padB}" stroke="rgba(148,163,184,0.16)" stroke-dasharray="3 3"/>`,
      `<text x="${gx.toFixed(1)}" y="${H - padB + 15}" text-anchor="middle" fill="#94a3b8" font-size="9.5">10^${exp}</text>`,
    );
  }

  const bars = FRONTIER_FACILITIES.map((f, i) => {
    const y = padT + i * rowH + 4;
    const bh = Math.max(10, rowH - 8);
    const logVal = Math.log10(f.yieldNS);
    const bw = Math.max(4, ((logVal - minLog) / (maxLog - minLog)) * plotW);
    return `
      <g>
        <text x="${padL - 8}" y="${(y + bh * 0.72).toFixed(1)}" text-anchor="end" fill="${f.highlight ? '#f8fafc' : '#cbd5e1'}" font-size="9.5" font-weight="${f.highlight ? '700' : '400'}">${f.name}</text>
        <rect x="${padL}" y="${y.toFixed(1)}" width="${bw.toFixed(1)}" height="${bh.toFixed(1)}" rx="3" fill="${f.color}" fill-opacity="${f.highlight ? '0.92' : '0.72'}"/>
        <text x="${(padL + bw + 5).toFixed(1)}" y="${(y + bh * 0.72).toFixed(1)}" fill="#e2e8f0" font-size="8.8" font-family="monospace">${fmtSci(f.yieldNS)}</text>
      </g>
    `;
  }).join('');

  return `
    <div class="bf-chart-card">
      <div class="bf-chart-title">Global Beam-Driven Neutron-Source Frontier (Vala et al. Sec. 1 + Modern SOTA)</div>
      <svg viewBox="0 0 ${W} ${H}" class="bf-chart-svg" role="img" aria-label="Log-scale neutron yield comparison across global beam-driven facilities">
        ${grid.join('')}
        ${bars}
        <text x="${padL + plotW / 2}" y="${H - 5}" text-anchor="middle" fill="#94a3b8" font-size="10">Continuous Neutron Yield (n/s, log₁₀ scale)</text>
      </svg>
      <p class="bf-chart-caption">IPR bridges the gap between compact 10¹⁰–10¹¹ n/s sealed tubes and multi-$10M supersonic gas-target (Phoenix/SHINE) or CW RFQ liquid-Li (IFMIF) facilities.</p>
    </div>
  `;
}

export function renderChapterChart(chartId: ChartId, op?: AcceleratorOperatingPoint): string {
  switch (chartId) {
    case 'solenoid-sweep':
      return renderLineChart({
        title: 'Fig. 5 · ECRIS Beam Current vs. Solenoid Current',
        xLabel: 'LEBT Solenoid Current (A)',
        yLabel: 'Beam Current (mA)',
        series: FIG5_SOLENOID_SWEEP,
        yFormat: v => v.toFixed(0),
        caption: 'Optimal solenoid focusing shifts right (205 A → 235 A) as extraction voltage stiffens the ion beam (25 → 38 kV).',
      });
    case 'mw-power-sweep':
      return renderLineChart({
        title: 'Fig. 6 · Pure D⁺ Current vs. Extraction Voltage & MW Power',
        xLabel: 'Extraction Voltage (kV)',
        yLabel: 'Analyzed D⁺ Current (mA)',
        series: FIG6_MW_POWER_SWEEP,
        yFormat: v => v.toFixed(0),
        caption: 'D⁺ output saturates near 300–400 W of 2.45 GHz microwave power at 10 mA.',
      });
    case 'gas-flow-sweep':
      return renderLineChart({
        title: 'Fig. 7 · Analyzed D⁺ Current vs. Gas Flow (9–15 sccm)',
        xLabel: 'Extraction Voltage (kV)',
        yLabel: 'Pure D⁺ Current (mA)',
        series: FIG7_GAS_FLOW_SWEEP,
        yFormat: v => v.toFixed(0),
        caption: 'Higher D₂ flow increases plasma density up to 14.6 mA at 35 kV before extraction optics roll off at 38 kV.',
      });
    case 'emittance-phase':
    case 'beam-profile':
      return renderEmittanceCard();
    case 'stationary-yield':
      return renderLineChart({
        title: 'Figs. 15–16 · Stationary 48.6 Ci TiT Yield (AAD)',
        xLabel: 'Beam Energy (keV)',
        yLabel: 'Neutron Yield (n/s)',
        series: [{label: '0.75 mA', color: '#38bdf8', points: FIG15_STATIONARY_ENERGY}],
        caption: `At 200 keV and 3.0 mA, the stationary 40 mm target reached 1.56 × 10¹¹ n/s (${FIG16_STATIONARY_CURRENT.length} current points measured).`,
      });
    case 'rotating-energy':
      return renderLineChart({
        title: 'Fig. 19 · Rotating 270 Ci TiT Yield vs. Beam Energy (³He)',
        xLabel: 'Deuteron Beam Energy (keV)',
        yLabel: 'Neutron Yield (n/s)',
        series: FIG19_ROTATING_ENERGY,
        caption: 'Higher energy increases penetration depth in TiT; yield scales nearly linearly with beam current (4 → 6 → 8 mA).',
      });
    case 'rotating-current': {
      const modelPts: XYPoint[] = [];
      const p250 = thickTargetFusionProbability(250, 'rotating-tit', 1.5).probability;
      for (let mA = 1; mA <= 8; mA++) {
        modelPts.push({x: mA, y: (mA * 1e-3 / E_CHARGE) * p250});
      }
      const liveY = op ? (op.beamCurrentMA * 1e-3 / E_CHARGE) * thickTargetFusionProbability(op.accelKV, op.targetMode, op.tritiumRatio).probability : undefined;
      return renderLineChart({
        title: 'Fig. 20 · Rotating 270 Ci TiT Yield @ 250 keV vs. Physics Model',
        xLabel: 'D⁺ Beam Current (mA)',
        yLabel: 'Neutron Yield (n/s)',
        series: [
          {label: 'IPR 250 keV', color: '#38bdf8', points: FIG20_ROTATING_CURRENT},
          {label: 'Bosch–Hale', color: '#fbbf24', points: modelPts},
        ],
        liveMarker: op && liveY !== undefined ? {x: Math.min(8, Math.max(1, op.beamCurrentMA)), y: liveY, label: 'Live'} : undefined,
        caption: 'Measured 270 Ci rotating target (blue) reaches 1.44 × 10¹² n/s at 8 mA, tracking thick-target Bosch–Hale stopping (gold).',
      });
    }
  }
}
