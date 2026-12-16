/**
 * Interactive SVG scientific charts & technical diagrams for Vala et al. (2025)
 * Figs. 2, 5–20, the thick-target cross-section vs. stopping-power chart,
 * exact parametric Twiss phase-space ellipses, and the Global Frontier chart.
 * Typography strictly uses var(--ap-sans) per AGENTS.md and typography.test.ts.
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
import {
  DEFAULT_OPERATING_POINT,
  evaluateAccelerator,
  targetStoppingFormulaKeVM2,
  type AcceleratorOperatingPoint,
} from './ipr-physics.js';
import {dtCrossSectionM2} from '../marathon/beam/fusion-reactor.js';

const M_DEUTERON_U = 2.014101778;
const M_TRITON_U = 3.016049282;
const DT_CM_RATIO = M_TRITON_U / (M_DEUTERON_U + M_TRITON_U);
const BARN_M2 = 1e-28;
const KEV_M2_TO_EV_1E15 = 1e22;

interface PlotSeries extends NamedSeries {
  readonly dashed?: boolean;
  readonly showDots?: boolean;
  readonly dotShape?: 'circle' | 'diamond';
  readonly lineWidth?: number;
  readonly hideLegend?: boolean;
}

interface PlotOptions {
  title: string;
  xLabel: string;
  yLabel: string;
  series: readonly PlotSeries[];
  xMin?: number;
  xMax?: number;
  xTicks?: readonly number[];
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

function diamondPath(cx: number, cy: number, r: number): string {
  return `M${cx.toFixed(1)},${(cy - r).toFixed(1)} L${(cx + r).toFixed(1)},${cy.toFixed(1)} L${cx.toFixed(1)},${(cy + r).toFixed(1)} L${(cx - r).toFixed(1)},${cy.toFixed(1)} Z`;
}

function renderLineChart(opts: PlotOptions): string {
  const W = 440;
  const H = 236;
  const padL = 56;
  const padR = 16;
  const padT = 30;
  const padB = 42;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  const allPts: XYPoint[] = opts.series.flatMap(s => [...s.points]);
  if (opts.liveMarker) allPts.push({x: opts.liveMarker.x, y: opts.liveMarker.y});

  const minX = opts.xMin ?? Math.min(...allPts.map(p => p.x));
  let maxX = opts.xMax ?? Math.max(...allPts.map(p => p.x));
  if (opts.liveMarker && opts.liveMarker.x > maxX) maxX = opts.liveMarker.x;
  const minY = Math.min(0, ...allPts.map(p => p.y));
  let maxY = Math.max(...allPts.map(p => p.y));
  if (maxX <= minX) maxX = minX + 1;
  if (maxY <= minY) maxY = minY + 1;
  const spanY = maxY - minY;
  maxY += spanY * 0.1;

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

  const xTickValues =
    opts.xTicks ?? Array.from({length: 5}, (_, i) => minX + ((maxX - minX) * i) / 4);
  for (const val of xTickValues) {
    if (val < minX - 1e-6 || val > maxX + 1e-6) continue;
    const gx = sx(val);
    gridLines.push(
      `<line x1="${gx.toFixed(1)}" y1="${padT}" x2="${gx.toFixed(1)}" y2="${H - padB}" stroke="rgba(148,163,184,0.10)"/>`,
      `<text x="${gx.toFixed(1)}" y="${H - padB + 15}" text-anchor="middle" fill="#94a3b8" font-size="10">${xFmt(val)}</text>`,
    );
  }

  const paths = opts.series
    .map(s => {
      const d = s.points
        .map((p, idx) => `${idx === 0 ? 'M' : 'L'}${sx(p.x).toFixed(1)},${sy(p.y).toFixed(1)}`)
        .join(' ');
      const dashAttr = s.dashed ? ' stroke-dasharray="5 3.5"' : '';
      const width = s.lineWidth ?? 2;
      const showDots = s.showDots ?? true;
      const dots = showDots
        ? s.points
            .map(p =>
              s.dotShape === 'diamond'
                ? `<path d="${diamondPath(sx(p.x), sy(p.y), 3.6)}" fill="${s.color}" stroke="#080c13" stroke-width="0.7"/>`
                : `<circle cx="${sx(p.x).toFixed(1)}" cy="${sy(p.y).toFixed(1)}" r="2.8" fill="${s.color}"/>`,
            )
            .join('')
        : '';
      return `<path d="${d}" fill="none" stroke="${s.color}" stroke-width="${width}"${dashAttr}/>${dots}`;
    })
    .join('');

  const legendSeries = opts.series.filter(s => !s.hideLegend);
  const legStep = Math.min(92, Math.floor(plotW / Math.max(1, legendSeries.length)));
  const legend = legendSeries
    .map((s, idx) => {
      const lx = padL + idx * legStep;
      const swatch = s.dashed
        ? `<line x1="0" y1="-2" x2="11" y2="-2" stroke="${s.color}" stroke-width="2" stroke-dasharray="3.5 2"/>`
        : s.dotShape === 'diamond'
          ? `<path d="${diamondPath(5.5, -2.5, 3.3)}" fill="${s.color}"/>`
          : `<rect width="10" height="3" y="-3.5" fill="${s.color}" rx="1"/>`;
      return `<g transform="translate(${lx},15)">${swatch}<text x="14" y="0" fill="#cbd5e1" font-size="9.5">${s.label}</text></g>`;
    })
    .join('');

  let liveSvg = '';
  if (opts.liveMarker) {
    const mx = sx(opts.liveMarker.x);
    const my = sy(opts.liveMarker.y);
    const labelRight = mx < W - padR - 58;
    const tx = labelRight ? mx + 9 : mx - 9;
    const anchor = labelRight ? 'start' : 'end';
    const ty = Math.max(padT + 12, Math.min(H - padB - 6, my - 6));
    liveSvg = `<g>
        <circle cx="${mx.toFixed(1)}" cy="${my.toFixed(1)}" r="6.5" fill="rgba(253,224,71,0.14)" stroke="#fde047" stroke-width="2"/>
        <circle cx="${mx.toFixed(1)}" cy="${my.toFixed(1)}" r="2.7" fill="#fde047"/>
        <text x="${tx.toFixed(1)}" y="${ty.toFixed(1)}" text-anchor="${anchor}" fill="#fef08a" font-size="9.5" font-weight="600">${opts.liveMarker.label}</text>
      </g>`;
  }

  return `
    <div class="bf-chart-card">
      <div class="bf-chart-title">${opts.title}</div>
      <svg viewBox="0 0 ${W} ${H}" class="bf-chart-svg" style="font-family: var(--ap-sans), sans-serif;" role="img" aria-label="${opts.title}">
        ${gridLines.join('')}
        <line x1="${padL}" y1="${padT}" x2="${padL}" y2="${H - padB}" stroke="#475569"/>
        <line x1="${padL}" y1="${H - padB}" x2="${W - padR}" y2="${H - padB}" stroke="#475569"/>
        ${paths}
        ${liveSvg}
        ${legend}
        <text x="${padL + plotW / 2}" y="${H - 7}" text-anchor="middle" fill="#cbd5e1" font-size="10.5">${opts.xLabel}</text>
        <text x="13" y="${padT + plotH / 2}" text-anchor="middle" fill="#cbd5e1" font-size="10.5" transform="rotate(-90 13 ${padT + plotH / 2})">${opts.yLabel}</text>
      </svg>
      ${opts.caption ? `<p class="bf-chart-caption">${opts.caption}</p>` : ''}
    </div>
  `;
}

/**
 * Dual-axis scientific plot of D-T fusion cross section sigma_DT(E) (barns, left cyan axis)
 * vs. electronic + nuclear stopping cross section S(E) (eV/(10^15 at/cm^2), right amber axis),
 * overlaid with the shaded thick-target yield integrand sigma(E)/S(E) from 5 keV to E0 = op.accelKV.
 */
export function renderCrossSectionStoppingChart(op: AcceleratorOperatingPoint): string {
  const W = 440;
  const H = 256;
  const padL = 46;
  const padR = 50;
  const padT = 38;
  const padB = 42;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  const eMinAxis = 10;
  const eMaxAxis = 320;
  const maxSigmaB = 5.5;

  const sampleCount = 96;
  const samples: {
    readonly e: number;
    readonly sigmaB: number;
    readonly sEV1e15: number;
    readonly integrand: number;
  }[] = [];

  let peakS = 0;
  let peakIntegrand = 0;
  let peakSigmaE = 108;
  let peakSigmaB = 0;

  for (let i = 0; i <= sampleCount; i++) {
    const e = 5 + ((eMaxAxis - 5) * i) / sampleCount;
    const eCM = e * DT_CM_RATIO;
    const sigmaM2 = eCM >= 0.5 && eCM <= 550 ? dtCrossSectionM2(eCM) : 0;
    const sigmaB = sigmaM2 / BARN_M2;
    const sKeVM2 = targetStoppingFormulaKeVM2(e, op.targetMode, op.tritiumRatio);
    const sEV1e15 = sKeVM2 * KEV_M2_TO_EV_1E15;
    const integrand = sKeVM2 > 0 ? sigmaM2 / sKeVM2 : 0;
    samples.push({e, sigmaB, sEV1e15, integrand});
    if (e >= eMinAxis && sEV1e15 > peakS) peakS = sEV1e15;
    if (integrand > peakIntegrand) peakIntegrand = integrand;
    if (sigmaB > peakSigmaB) {
      peakSigmaB = sigmaB;
      peakSigmaE = e;
    }
  }

  const maxS = Math.max(25, Math.ceil((peakS * 1.12) / 5) * 5);
  const sx = (e: number) => padL + ((e - eMinAxis) / (eMaxAxis - eMinAxis)) * plotW;
  const sySigma = (b: number) => padT + plotH - (b / maxSigmaB) * plotH;
  const syStop = (s: number) => padT + plotH - (s / maxS) * plotH;
  const syIntegrand = (w: number) =>
    padT + plotH - (peakIntegrand > 0 ? (w / peakIntegrand) * plotH * 0.76 : 0);

  const curveSamples = samples.filter(p => p.e >= eMinAxis);
  const sigmaPath = curveSamples
    .map((p, i) => `${i === 0 ? 'M' : 'L'}${sx(p.e).toFixed(1)},${sySigma(p.sigmaB).toFixed(1)}`)
    .join(' ');
  const stopPath = curveSamples
    .map((p, i) => `${i === 0 ? 'M' : 'L'}${sx(p.e).toFixed(1)},${syStop(p.sEV1e15).toFixed(1)}`)
    .join(' ');

  // Shaded thick-target yield integrand sigma(E)/S(E) from 5 keV to E0 = op.accelKV
  const e0Clamped = Math.min(eMaxAxis, Math.max(eMinAxis, op.accelKV));
  const areaPts: {x: number; y: number}[] = [];
  for (const p of samples) {
    if (p.e <= e0Clamped) {
      areaPts.push({x: sx(Math.max(eMinAxis, p.e)), y: syIntegrand(p.integrand)});
    }
  }
  // Exact endpoint at E0
  const e0SigmaM2 = dtCrossSectionM2(e0Clamped * DT_CM_RATIO);
  const e0SKeVM2 = targetStoppingFormulaKeVM2(e0Clamped, op.targetMode, op.tritiumRatio);
  const e0Integrand = e0SKeVM2 > 0 ? e0SigmaM2 / e0SKeVM2 : 0;
  areaPts.push({x: sx(e0Clamped), y: syIntegrand(e0Integrand)});

  const baselineY = (padT + plotH).toFixed(1);
  const integrandOutline = areaPts
    .map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`)
    .join(' ');
  const integrandFill =
    areaPts.length > 1
      ? `${integrandOutline} L${sx(e0Clamped).toFixed(1)},${baselineY} L${padL.toFixed(1)},${baselineY} Z`
      : '';

  // Grid & dual Y axes
  const grid: string[] = [];
  for (let b = 0; b <= 5; b++) {
    const gy = sySigma(b);
    grid.push(
      `<line x1="${padL}" y1="${gy.toFixed(1)}" x2="${W - padR}" y2="${gy.toFixed(1)}" stroke="rgba(148,163,184,0.14)" stroke-dasharray="3 3"/>`,
      `<text x="${padL - 7}" y="${(gy + 3.5).toFixed(1)}" text-anchor="end" fill="#45c8ec" font-size="9.5">${b}</text>`,
    );
  }
  const sSteps = 5;
  for (let i = 0; i <= sSteps; i++) {
    const val = (maxS * i) / sSteps;
    const gy = syStop(val);
    grid.push(
      `<text x="${W - padR + 7}" y="${(gy + 3.5).toFixed(1)}" text-anchor="start" fill="#f59e0b" font-size="9.5">${Math.round(val)}</text>`,
    );
  }
  for (const eTick of [10, 50, 100, 150, 200, 250, 300]) {
    const gx = sx(eTick);
    grid.push(
      `<line x1="${gx.toFixed(1)}" y1="${padT}" x2="${gx.toFixed(1)}" y2="${H - padB}" stroke="rgba(148,163,184,0.10)"/>`,
      `<text x="${gx.toFixed(1)}" y="${H - padB + 15}" text-anchor="middle" fill="#94a3b8" font-size="9.5">${eTick}</text>`,
    );
  }

  // Live E0 vertical marker
  const e0X = sx(e0Clamped);
  const e0SigmaB = e0SigmaM2 / BARN_M2;
  const e0PillX = Math.max(padL + 38, Math.min(W - padR - 38, e0X));
  const e0Marker = `
    <g>
      <line x1="${e0X.toFixed(1)}" y1="${padT}" x2="${e0X.toFixed(1)}" y2="${H - padB}" stroke="#fde047" stroke-width="1.8"/>
      <circle cx="${e0X.toFixed(1)}" cy="${sySigma(e0SigmaB).toFixed(1)}" r="4.2" fill="#fde047" stroke="#080c13" stroke-width="1.2"/>
      <rect x="${(e0PillX - 38).toFixed(1)}" y="${(padT - 15).toFixed(1)}" width="76" height="15" rx="4" fill="#1e293b" stroke="#fde047" stroke-width="1"/>
      <text x="${e0PillX.toFixed(1)}" y="${(padT - 4.5).toFixed(1)}" text-anchor="middle" fill="#fef08a" font-size="9" font-weight="700">E₀ = ${op.accelKV} keV</text>
    </g>
  `;

  // Optional dashed amber E0/2 marker when 90° mass separation is OFF
  let d2Marker = '';
  if (!op.massSeparationEnabled) {
    const eHalf = op.accelKV / 2;
    const eHalfClamped = Math.min(eMaxAxis, Math.max(eMinAxis, eHalf));
    const hx = sx(eHalfClamped);
    const hSigmaB = dtCrossSectionM2(eHalfClamped * DT_CM_RATIO) / BARN_M2;
    const hPillX = Math.max(padL + 42, Math.min(W - padR - 42, hx));
    const hPillY = padT + 6;
    d2Marker = `
      <g>
        <line x1="${hx.toFixed(1)}" y1="${padT}" x2="${hx.toFixed(1)}" y2="${H - padB}" stroke="#f59e0b" stroke-width="1.8" stroke-dasharray="4 3"/>
        <circle cx="${hx.toFixed(1)}" cy="${sySigma(hSigmaB).toFixed(1)}" r="4" fill="#f59e0b" stroke="#080c13" stroke-width="1.2"/>
        <rect x="${(hPillX - 42).toFixed(1)}" y="${hPillY.toFixed(1)}" width="84" height="15" rx="4" fill="#2a1805" stroke="#f59e0b" stroke-width="1"/>
        <text x="${hPillX.toFixed(1)}" y="${(hPillY + 10.5).toFixed(1)}" text-anchor="middle" fill="#fcd34d" font-size="9" font-weight="700">D₂⁺ → ${Math.round(eHalf)} keV</text>
      </g>
    `;
  }

  const targetShort = op.targetMode === 'lit-comparison' ? 'LiT' : 'TiT';
  const effRatio = op.targetMode === 'lit-comparison' ? Math.min(1, op.tritiumRatio) : op.tritiumRatio;
  const peakX = sx(peakSigmaE);
  const peakY = sySigma(peakSigmaB);

  const caption = !op.massSeparationEnabled
    ? `Unseparated D₂⁺ splits to E₀/2 = ${Math.round(op.accelKV / 2)} keV per deuteron (dashed amber), losing most of the shaded σ/S yield integral while dumping full heating power into ${targetShort}.`
    : `Shaded cyan shows where neutrons are born (σ_DT/S(E) integrated from 5 keV to E₀ = ${op.accelKV} keV in ${targetShort}, ratio ${effRatio.toFixed(2)}). Starting above the ~108 keV resonance lets deuterons slow right through the peak.`;

  return `
    <div class="bf-chart-card">
      <div class="bf-chart-title">D–T Fusion Cross Section σ(E) vs. ${targetShort} Stopping Power S(E)</div>
      <svg viewBox="0 0 ${W} ${H}" class="bf-chart-svg" style="font-family: var(--ap-sans), sans-serif;" role="img" aria-label="Dual-axis plot of D-T fusion cross section and target stopping power with shaded thick-target yield integrand">
        ${grid.join('')}
        ${integrandFill ? `<path d="${integrandFill}" fill="rgba(69,200,236,0.20)"/>` : ''}
        ${integrandOutline ? `<path d="${integrandOutline}" fill="none" stroke="rgba(69,200,236,0.55)" stroke-width="1.2"/>` : ''}
        <path d="${stopPath}" fill="none" stroke="#f59e0b" stroke-width="2.1"/>
        <path d="${sigmaPath}" fill="none" stroke="#45c8ec" stroke-width="2.3"/>
        <circle cx="${peakX.toFixed(1)}" cy="${peakY.toFixed(1)}" r="3.4" fill="none" stroke="#45c8ec" stroke-width="1.4"/>
        <text x="${(peakX + 7).toFixed(1)}" y="${(peakY + 3).toFixed(1)}" fill="#7dd3fc" font-size="9">5.0 b @ ~108 keV</text>
        ${d2Marker}
        ${e0Marker}
        <line x1="${padL}" y1="${padT}" x2="${padL}" y2="${H - padB}" stroke="#45c8ec" stroke-opacity="0.7"/>
        <line x1="${W - padR}" y1="${padT}" x2="${W - padR}" y2="${H - padB}" stroke="#f59e0b" stroke-opacity="0.7"/>
        <line x1="${padL}" y1="${H - padB}" x2="${W - padR}" y2="${H - padB}" stroke="#475569"/>

        <g transform="translate(${padL},13)">
          <rect width="10" height="3" y="-3.5" fill="#45c8ec" rx="1"/>
          <text x="14" y="0" fill="#cbd5e1" font-size="9.5">σ_DT (barns)</text>
          <g transform="translate(106,0)">
            <rect width="10" height="3" y="-3.5" fill="#f59e0b" rx="1"/>
            <text x="14" y="0" fill="#cbd5e1" font-size="9.5">S(E) ${targetShort}</text>
          </g>
          <g transform="translate(206,0)">
            <rect width="10" height="7" y="-6" fill="rgba(69,200,236,0.28)" stroke="rgba(69,200,236,0.7)" stroke-width="0.9" rx="1"/>
            <text x="14" y="0" fill="#cbd5e1" font-size="9.5">Yield ∫ σ/S dE</text>
          </g>
        </g>

        <text x="${padL + plotW / 2}" y="${H - 7}" text-anchor="middle" fill="#cbd5e1" font-size="10.5">Deuteron Lab Energy E (keV)</text>
        <text x="13" y="${padT + plotH / 2}" text-anchor="middle" fill="#45c8ec" font-size="10" transform="rotate(-90 13 ${padT + plotH / 2})">σ_DT (barns)</text>
        <text x="${W - 11}" y="${padT + plotH / 2}" text-anchor="middle" fill="#f59e0b" font-size="9.5" transform="rotate(90 ${W - 11} ${padT + plotH / 2})">S(E) eV/(10¹⁵ at/cm²)</text>
      </svg>
      <p class="bf-chart-caption">${caption}</p>
    </div>
  `;
}

/**
 * Exact 64-point parametric Twiss phase-space ellipses sampled from IPR's
 * measured slit-wire emittance data (Figs. 12–13):
 *   x(phi)  =  sqrt(eps * beta) * cos(phi)
 *   x'(phi) = -sqrt(eps / beta) * (alpha * cos(phi) + sin(phi))
 * Plotted on a shared physical coordinate frame so the real X vs. Y size and
 * eccentricity difference is directly visible.
 */
function buildTwissEllipsePath(
  epsPiMmMrad: number,
  alpha: number,
  beta: number,
  xMaxMM: number,
  xpMaxMrad: number,
  rxPx: number,
  ryPx: number,
  samples = 64,
): string {
  const ampX = Math.sqrt(epsPiMmMrad * beta);
  const ampXp = Math.sqrt(epsPiMmMrad / beta);
  const pts: string[] = [];
  for (let i = 0; i < samples; i++) {
    const phi = (2 * Math.PI * i) / samples;
    const c = Math.cos(phi);
    const s = Math.sin(phi);
    const xMM = ampX * c;
    const xpMrad = -ampXp * (alpha * c + s);
    const px = (xMM / xMaxMM) * rxPx;
    // Invert vertical axis so positive x' points UP (positive slope when alpha < 0)
    const py = -(xpMrad / xpMaxMrad) * ryPx;
    pts.push(`${i === 0 ? 'M' : 'L'}${px.toFixed(2)},${py.toFixed(2)}`);
  }
  return `${pts.join(' ')} Z`;
}

function renderEmittanceCard(): string {
  const W = 440;
  const H = 228;
  const xMaxMM = 8.0;
  const xpMaxMrad = 28.0;
  const rxPx = 78;
  const ryPx = 62;

  const drawPanel = (
    cx: number,
    cy: number,
    title: string,
    axisX: string,
    axisXp: string,
    e: (typeof FIGS12_13_EMITTANCE)[number],
    color: string,
  ) => {
    const geoPath = buildTwissEllipsePath(e.eGeoPiMmMrad, e.alpha, e.beta, xMaxMM, xpMaxMrad, rxPx, ryPx, 64);
    const rmsPath = buildTwissEllipsePath(e.rmsEmitPiMmMrad, e.alpha, e.beta, xMaxMM, xpMaxMrad, rxPx, ryPx, 64);
    const tickX = (6 / xMaxMM) * rxPx;
    const tickY = (20 / xpMaxMrad) * ryPx;

    return `
      <g transform="translate(${cx},${cy})">
        <rect x="${-rxPx}" y="${-ryPx}" width="${rxPx * 2}" height="${ryPx * 2}" fill="rgba(15,23,42,0.55)" stroke="rgba(148,163,184,0.18)" rx="4"/>
        <line x1="${-rxPx}" y1="0" x2="${rxPx}" y2="0" stroke="rgba(148,163,184,0.34)"/>
        <line x1="0" y1="${-ryPx}" x2="0" y2="${ryPx}" stroke="rgba(148,163,184,0.34)"/>

        <line x1="${tickX.toFixed(1)}" y1="-3" x2="${tickX.toFixed(1)}" y2="3" stroke="#64748b"/>
        <line x1="${(-tickX).toFixed(1)}" y1="-3" x2="${(-tickX).toFixed(1)}" y2="3" stroke="#64748b"/>
        <line x1="-3" y1="${(-tickY).toFixed(1)}" x2="3" y2="${(-tickY).toFixed(1)}" stroke="#64748b"/>
        <line x1="-3" y1="${tickY.toFixed(1)}" x2="3" y2="${tickY.toFixed(1)}" stroke="#64748b"/>
        <text x="${tickX.toFixed(1)}" y="13" text-anchor="middle" fill="#64748b" font-size="9">+6</text>
        <text x="${(-tickX).toFixed(1)}" y="13" text-anchor="middle" fill="#64748b" font-size="9">−6</text>
        <text x="-6" y="${(-tickY + 3).toFixed(1)}" text-anchor="end" fill="#64748b" font-size="9">+20</text>
        <text x="-6" y="${(tickY + 3).toFixed(1)}" text-anchor="end" fill="#64748b" font-size="9">−20</text>

        <path d="${geoPath}" fill="${color}" fill-opacity="0.17" stroke="${color}" stroke-width="1.9"/>
        <path d="${rmsPath}" fill="${color}" fill-opacity="0.30" stroke="${color}" stroke-opacity="0.85" stroke-width="1.1" stroke-dasharray="3 2"/>

        <text x="${(rxPx - 4).toFixed(1)}" y="${(-ryPx + 12).toFixed(1)}" text-anchor="end" fill="#94a3b8" font-size="9">diverging</text>
        <text x="${(rxPx - 4).toFixed(1)}" y="${(ryPx - 5).toFixed(1)}" text-anchor="end" fill="#94a3b8" font-size="9">${axisX} (mm)</text>
        <text x="6" y="${(-ryPx + 12).toFixed(1)}" text-anchor="start" fill="#94a3b8" font-size="9">${axisXp} (mrad)</text>

        <text y="${-ryPx - 12}" text-anchor="middle" fill="#e2e8f0" font-size="11" font-weight="600">${title}</text>
        <text y="${ryPx + 16}" text-anchor="middle" fill="#cbd5e1" font-size="9.5">α = ${e.alpha.toFixed(2)} · β = ${e.beta.toFixed(2)} mm/mrad</text>
        <text y="${ryPx + 30}" text-anchor="middle" fill="#94a3b8" font-size="9.5">εₙ = ${e.rmsNormEmitPiMmMrad} π·mm·mrad (RMS ${e.rmsEmitPiMmMrad})</text>
      </g>
    `;
  };

  return `
    <div class="bf-chart-card">
      <div class="bf-chart-title">Measured LEBT Twiss Phase Space (64-pt Exact Ellipses · Figs. 12–13)</div>
      <svg viewBox="0 0 ${W} ${H}" class="bf-chart-svg" style="font-family: var(--ap-sans), sans-serif;" role="img" aria-label="Exact parametric Twiss phase-space ellipses for horizontal X and vertical Y planes">
        ${drawPanel(112, 102, 'Horizontal X–X′', 'x', 'x′', FIGS12_13_EMITTANCE[0], '#38bdf8')}
        ${drawPanel(328, 102, 'Vertical Y–Y′', 'y', 'y′', FIGS12_13_EMITTANCE[1], '#f472b6')}
      </svg>
      <p class="bf-chart-caption"><strong>α = −½ dβ/ds &lt; 0 → diverging:</strong> both ellipses tilt upward to the right (positive x–x′ correlation), so outer ions angle outward. On the same ±8 mm × ±28 mrad axes, Y (α = −2.12, β = 0.62) is steeper and wider than X (α = −1.63, β = 0.53); dashed inner contour is 1σ RMS, solid outer is geometric emittance. Measured 9.6 mA spot FWHM: ${FIGS10_11_BEAM_PROFILE.x.fwhmMM.toFixed(2)} × ${FIGS10_11_BEAM_PROFILE.y.fwhmMM.toFixed(2)} mm (full width ${FIGS10_11_BEAM_PROFILE.x.reportedWidthMM} × ${FIGS10_11_BEAM_PROFILE.y.reportedWidthMM} mm).</p>
    </div>
  `;
}

/** Interactive Fig. 2 Control System Architecture (clickable nodes highlight 3D subsystems). */
export function renderControlArchitectureSvg(): string {
  return `
    <div class="bf-chart-card">
      <div class="bf-chart-title">3-Potential Control &amp; Optical-Fiber Topology (Click Nodes to Focus 3D)</div>
      <svg viewBox="0 0 440 238" class="bf-chart-svg" style="font-family: var(--ap-sans), sans-serif;" role="img" aria-label="Three-potential control system architecture">
        <!-- Control Room Box -->
        <rect x="74" y="6" width="292" height="44" rx="6" fill="rgba(56,189,248,0.08)" stroke="rgba(56,189,248,0.45)"/>
        <text x="220" y="21" text-anchor="middle" fill="#7dd3fc" font-size="9.5" font-weight="700">CONTROL ROOM PC (TCP/IP)</text>
        <text x="220" y="38" text-anchor="middle" fill="#e2e8f0" font-size="9.5">ECR GUI  ·  Cosy Lab Beamline GUI  ·  Archive DB</text>
        <line x1="336" y1="50" x2="336" y2="72" stroke="#38bdf8" stroke-width="1.8"/>

        <!-- HV Deck Box (+300 kV) -->
        <rect x="6" y="72" width="192" height="158" rx="7" fill="rgba(249,115,22,0.09)" stroke="rgba(249,115,22,0.55)"/>
        <text x="102" y="88" text-anchor="middle" fill="#fdba74" font-size="9.5" font-weight="700">HV DECK (+300 kV FLOATING)</text>
        <g class="bf-svg-link" data-focus-3d="control-system">
          <rect x="14" y="96" width="176" height="23" rx="4" fill="#1e293b" stroke="#fb923c"/>
          <text x="102" y="111" text-anchor="middle" fill="#f8fafc" font-size="9">Ethernet Switch · NI cRIO</text>
        </g>
        <g class="bf-svg-link" data-focus-3d="ecris">
          <rect x="14" y="125" width="85" height="25" rx="4" fill="#1e293b" stroke="#94a3b8"/>
          <text x="56.5" y="141" text-anchor="middle" fill="#e2e8f0" font-size="9">ECRIS + Trip</text>
        </g>
        <g class="bf-svg-link" data-focus-3d="lebt-quads">
          <rect x="105" y="125" width="85" height="25" rx="4" fill="#1e293b" stroke="#94a3b8"/>
          <text x="147.5" y="141" text-anchor="middle" fill="#e2e8f0" font-size="9">LEBT Supplies</text>
        </g>
        <g class="bf-svg-link" data-focus-3d="lebt-bds">
          <rect x="14" y="156" width="85" height="25" rx="4" fill="#1e293b" stroke="#94a3b8"/>
          <text x="56.5" y="172" text-anchor="middle" fill="#e2e8f0" font-size="9">FC / Emittance</text>
        </g>
        <g class="bf-svg-link" data-focus-3d="vacuum-system">
          <rect x="105" y="156" width="85" height="25" rx="4" fill="#1e293b" stroke="#2dd4bf"/>
          <text x="147.5" y="172" text-anchor="middle" fill="#e2e8f0" font-size="9">LEBT Vacuum</text>
        </g>
        <rect x="14" y="188" width="176" height="28" rx="4" fill="rgba(15,23,42,0.82)" stroke="rgba(148,163,184,0.3)"/>
        <text x="102" y="205" text-anchor="middle" fill="#94a3b8" font-size="9">JXC918 Drives · Serial Server</text>

        <!-- OPTICAL FIBER BRIDGE -->
        <line x1="198" y1="108" x2="244" y2="108" stroke="#fde047" stroke-width="3.5"/>
        <g class="bf-svg-link" data-focus-3d="control-system">
          <rect x="200" y="92" width="42" height="32" rx="4" fill="#422006" stroke="#facc15"/>
          <text x="221" y="106" text-anchor="middle" fill="#fef08a" font-size="9" font-weight="700">FIBER</text>
          <text x="221" y="119" text-anchor="middle" fill="#fde047" font-size="9">300 kV</text>
        </g>

        <!-- Ground Potential Box (0 V) -->
        <rect x="244" y="72" width="190" height="158" rx="7" fill="rgba(59,130,246,0.09)" stroke="rgba(59,130,246,0.55)"/>
        <text x="339" y="88" text-anchor="middle" fill="#93c5fd" font-size="9.5" font-weight="700">HALL GROUND (0 V EARTH)</text>
        <g class="bf-svg-link" data-focus-3d="control-system">
          <rect x="252" y="96" width="174" height="23" rx="4" fill="#1e293b" stroke="#60a5fa"/>
          <text x="339" y="111" text-anchor="middle" fill="#f8fafc" font-size="9">Ethernet Switch · NI cRIO</text>
        </g>
        <g class="bf-svg-link" data-focus-3d="mebt-quads">
          <rect x="252" y="125" width="84" height="25" rx="4" fill="#1e293b" stroke="#94a3b8"/>
          <text x="294" y="141" text-anchor="middle" fill="#e2e8f0" font-size="9">MEBT Quads</text>
        </g>
        <g class="bf-svg-link" data-focus-3d="mebt-bds">
          <rect x="342" y="125" width="84" height="25" rx="4" fill="#1e293b" stroke="#94a3b8"/>
          <text x="384" y="141" text-anchor="middle" fill="#e2e8f0" font-size="9">NPCT + Valves</text>
        </g>
        <g class="bf-svg-link" data-focus-3d="hvps">
          <rect x="252" y="156" width="84" height="25" rx="4" fill="#1e293b" stroke="#fb7185"/>
          <text x="294" y="172" text-anchor="middle" fill="#e2e8f0" font-size="9">HVPS RS-232</text>
        </g>
        <g class="bf-svg-link" data-focus-3d="vacuum-system">
          <rect x="342" y="156" width="84" height="25" rx="4" fill="#1e293b" stroke="#2dd4bf"/>
          <text x="384" y="172" text-anchor="middle" fill="#e2e8f0" font-size="9">MEBT Vacuum</text>
        </g>
        <rect x="252" y="188" width="174" height="28" rx="4" fill="rgba(15,23,42,0.82)" stroke="rgba(148,163,184,0.3)"/>
        <text x="339" y="205" text-anchor="middle" fill="#94a3b8" font-size="9">3 Separate Grounds (&lt; 1 Ω each)</text>
      </svg>
    </div>
  `;
}

/** Log-scale Global Accelerator Neutron-Source Frontier Chart (10^10 -> 10^18 n/s). */
export function renderFrontierChart(): string {
  const W = 440;
  const H = 228;
  const padL = 132;
  const padR = 34;
  const padT = 22;
  const padB = 34;
  const plotW = W - padL - padR;
  const minLog = 10;
  const maxLog = 18;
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
        <text x="${(padL + bw + 5).toFixed(1)}" y="${(y + bh * 0.72).toFixed(1)}" fill="#e2e8f0" font-size="9">${fmtSci(f.yieldNS)}</text>
      </g>
    `;
  }).join('');

  return `
    <div class="bf-chart-card">
      <div class="bf-chart-title">Global Beam-Driven Neutron-Source Frontier (Vala et al. + Modern SOTA)</div>
      <svg viewBox="0 0 ${W} ${H}" class="bf-chart-svg" style="font-family: var(--ap-sans), sans-serif;" role="img" aria-label="Log-scale neutron yield comparison across global beam-driven facilities">
        ${grid.join('')}
        ${bars}
        <text x="${padL + plotW / 2}" y="${H - 5}" text-anchor="middle" fill="#94a3b8" font-size="10">Continuous Neutron Yield (n/s, log₁₀ scale)</text>
      </svg>
      <p class="bf-chart-caption">IPR bridges compact 10¹⁰–10¹¹ n/s sealed tubes and multi-$10M supersonic gas-target (Phoenix/SHINE) or CW RFQ liquid-Li (IFMIF) facilities.</p>
    </div>
  `;
}

export function renderChapterChart(chartId: ChartId, op?: AcceleratorOperatingPoint): string {
  const activeOp = op ?? DEFAULT_OPERATING_POINT;

  switch (chartId) {
    case 'sigma-stopping':
      return renderCrossSectionStoppingChart(activeOp);
    case 'fig2-schematic':
      return renderControlArchitectureSvg();
    case 'solenoid-sweep':
      return renderLineChart({
        title: 'Fig. 5 · ECRIS Beam Current vs. Solenoid Current',
        xLabel: 'LEBT Solenoid Current (A)',
        yLabel: 'Beam Current (mA)',
        series: FIG5_SOLENOID_SWEEP,
        yFormat: v => v.toFixed(0),
        caption:
          'Optimal solenoid focusing shifts right (205 A → 235 A) as extraction voltage stiffens the ion beam (25 → 38 kV).',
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
        caption:
          'Higher D₂ flow increases plasma density up to 14.6 mA at 35 kV before extraction optics roll off at 38 kV.',
      });
    case 'emittance':
    case 'emittance-phase':
    case 'beam-profile':
      return renderEmittanceCard();
    case 'stationary-yield': {
      const eUpper = Math.max(165, op ? op.accelKV : 165);
      const modelPts: XYPoint[] = [];
      for (let e = 95; e <= eUpper; e += 10) {
        const y = evaluateAccelerator({
          ...DEFAULT_OPERATING_POINT,
          accelKV: e,
          beamCurrentMA: 0.75,
          targetMode: 'stationary-tit',
          tritiumRatio: 1.5,
          massSeparationEnabled: true,
        }).neutronYieldNS;
        modelPts.push({x: e, y});
      }
      if (modelPts[modelPts.length - 1].x < eUpper) {
        modelPts.push({
          x: eUpper,
          y: evaluateAccelerator({
            ...DEFAULT_OPERATING_POINT,
            accelKV: eUpper,
            beamCurrentMA: 0.75,
            targetMode: 'stationary-tit',
            tritiumRatio: 1.5,
            massSeparationEnabled: true,
          }).neutronYieldNS,
        });
      }

      const liveMarker = op
        ? op.targetMode === 'stationary-tit'
          ? {
              x: op.accelKV,
              y: evaluateAccelerator(op).neutronYieldNS,
              label: `Live (${op.beamCurrentMA.toFixed(1)} mA)`,
            }
          : {
              x: op.accelKV,
              y: evaluateAccelerator({
                ...DEFAULT_OPERATING_POINT,
                accelKV: op.accelKV,
                beamCurrentMA: 0.75,
                targetMode: 'stationary-tit',
                tritiumRatio: op.tritiumRatio,
                massSeparationEnabled: op.massSeparationEnabled,
              }).neutronYieldNS,
              label: `0.75 mA @ ${op.accelKV} kV`,
            }
        : undefined;

      return renderLineChart({
        title: 'Fig. 15 · Stationary 48.6 Ci TiT Yield vs. Model (0.75 mA, AAD)',
        xLabel: 'Deuteron Beam Energy (keV)',
        yLabel: 'Neutron Yield (n/s)',
        xMin: 95,
        xMax: eUpper,
        series: [
          {
            label: 'IPR 0.75 mA',
            color: '#38bdf8',
            points: FIG15_STATIONARY_ENERGY,
            dotShape: 'diamond',
          },
          {
            label: 'Model 0.75 mA',
            color: '#fbbf24',
            points: modelPts,
            showDots: false,
            lineWidth: 2.2,
          },
        ],
        liveMarker,
        caption: `Model overlays IPR’s 0.75 mA stationary TiT energy sweep (48.6 Ci, 40 mm disc); at 200 keV and 3.0 mA the same target reached 1.56 × 10¹¹ n/s (${FIG16_STATIONARY_CURRENT.length} current points measured).`,
      });
    }
    case 'rotating-energy': {
      const eMax = Math.max(260, op ? op.accelKV : 260);
      const modelPts: XYPoint[] = [];
      for (let e = 100; e <= eMax; e += 10) {
        const y = evaluateAccelerator({
          ...DEFAULT_OPERATING_POINT,
          accelKV: e,
          beamCurrentMA: 8,
          targetMode: 'rotating-tit',
        }).neutronYieldNS;
        modelPts.push({x: e, y});
      }
      const res = op ? evaluateAccelerator(op) : undefined;
      return renderLineChart({
        title: 'Fig. 19 · Rotating 270 Ci TiT Yield vs. Energy & Live Model',
        xLabel: 'Deuteron Beam Energy (keV)',
        yLabel: 'Neutron Yield (n/s)',
        xMin: 100,
        xMax: eMax,
        series: [
          ...FIG19_ROTATING_ENERGY.map(s => ({...s, dotShape: 'diamond' as const})),
          {
            label: 'Model 8 mA',
            color: '#fbbf24',
            points: modelPts,
            showDots: false,
            lineWidth: 2.2,
          },
        ],
        liveMarker:
          op && res
            ? {
                x: op.accelKV,
                y: res.neutronYieldNS,
                label: `Live (${op.accelKV} kV)`,
              }
            : undefined,
        caption:
          'Gold curve overlays our thick-target TiT model at 8 mA across 100–260 keV against IPR’s Fig. 19 diamonds (4, 6, 8 mA); yellow ring tracks your live operating point.',
      });
    }
    case 'rotating-current': {
      const xUpper = Math.max(15, op ? op.beamCurrentMA : 15);
      const modelMeasured: XYPoint[] = [];
      for (let mA = 0; mA <= 8; mA += 1) {
        modelMeasured.push({
          x: mA,
          y: evaluateAccelerator({
            ...DEFAULT_OPERATING_POINT,
            accelKV: 250,
            beamCurrentMA: mA,
            targetMode: 'rotating-tit',
            tritiumRatio: 1.5,
            massSeparationEnabled: true,
          }).neutronYieldNS,
        });
      }
      const modelExtrap: XYPoint[] = [];
      for (let mA = 8; mA <= xUpper; mA += 1) {
        modelExtrap.push({
          x: mA,
          y: evaluateAccelerator({
            ...DEFAULT_OPERATING_POINT,
            accelKV: 250,
            beamCurrentMA: mA,
            targetMode: 'rotating-tit',
            tritiumRatio: 1.5,
            massSeparationEnabled: true,
          }).neutronYieldNS,
        });
      }
      if (modelExtrap[modelExtrap.length - 1].x < xUpper) {
        modelExtrap.push({
          x: xUpper,
          y: evaluateAccelerator({
            ...DEFAULT_OPERATING_POINT,
            accelKV: 250,
            beamCurrentMA: xUpper,
            targetMode: 'rotating-tit',
            tritiumRatio: 1.5,
            massSeparationEnabled: true,
          }).neutronYieldNS,
        });
      }

      const liveRes = op ? evaluateAccelerator(op) : undefined;
      return renderLineChart({
        title: 'Fig. 20 · Rotating 270 Ci TiT Yield @ 250 keV (Measured & Extrapolated)',
        xLabel: 'D⁺ Beam Current (mA)',
        yLabel: 'Neutron Yield (n/s)',
        xMin: 0,
        xMax: xUpper,
        xTicks: [0, 3, 6, 9, 12, 15],
        series: [
          {
            label: 'IPR 1–8 mA',
            color: '#38bdf8',
            points: FIG20_ROTATING_CURRENT,
            dotShape: 'diamond',
          },
          {
            label: 'Model 0–8 mA',
            color: '#fbbf24',
            points: modelMeasured,
            showDots: false,
            lineWidth: 2.2,
          },
          {
            label: 'Extrap. 8–15 mA',
            color: '#fbbf24',
            points: modelExtrap,
            showDots: false,
            dashed: true,
            lineWidth: 2.0,
          },
        ],
        liveMarker:
          op && liveRes
            ? {
                x: op.beamCurrentMA,
                y: liveRes.neutronYieldNS,
                label: `Live (${op.beamCurrentMA.toFixed(1)} mA)`,
              }
            : undefined,
        caption:
          'Measured 270 Ci rotating target (cyan diamonds) reaches 1.44 × 10¹² n/s at 8 mA; solid gold tracks the measured 1–8 mA range and dashed gold extrapolates to 15 mA. Live yellow dot plots true unclamped beam current.',
      });
    }
  }
}
