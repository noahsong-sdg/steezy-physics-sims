// src/studies/smes/smes-presentation.ts
import './smes-presentation.css';
import {
  BUILT_MAGNET_ROWS,
  CORNER_ROWS,
  DECISION_MEASUREMENTS,
  FIELD_SCALING_ROWS,
  FRONTIER_600,
  NBTI_MINUS_SUPERCAP,
  NI_TAU_ROWS,
  TAPE_PRICE_STOPS,
} from './smes-data.js';
import {
  DEFAULT_EXPLORER_SCENARIO,
  type ExplorerScenario,
  greenStraussBuiltMagnetBandM,
  nbtiSystemTotalM,
  shieldRelease,
  simulateClusterTrace,
} from './smes-model.js';

type Tick = (now: number) => boolean;

interface Kpi {
  count(value: number, format: (n: number) => string, sub: string): void;
  text(value: string, sub: string, label?: string): void;
}

interface Ctx {
  controls: HTMLElement;
  stage: HTMLElement;
  signal: AbortSignal;
  kpi: Kpi;
  setCta(build: () => ExplorerScenario): void;
  tick(fn: Tick): void;
  after(fn: () => void): void;
  reduced(): boolean;
}

interface SlideDef {
  label: string;
  eyebrow: string;
  title: string;
  thesis: string;
  kpiLabel: string;
  cta: boolean;
  notes: readonly string[];
  prov: string;
  build: (c: Ctx) => void;
}

const SLIDE_COUNT = 7;
const CONVERTER_M = 13.1; // converter + controls, $M (converter-floor analysis)
const SUPERCAP_M = 18.3; // supercapacitor bank, $M
const CRYO_SHARED_M = 1.3; // existing cryoplant share of the magnet system, $M
const CENTRAL_ROW = 4;
const ERCOT_ROW = 2;

function at<T>(a: readonly T[], i: number): T {
  const v = a[i];
  if (v === undefined) throw new RangeError(`smes-presentation: missing index ${i}`);
  return v;
}
function q<T extends Element = HTMLElement>(root: ParentNode, sel: string): T {
  const el = root.querySelector<T>(sel);
  if (!el) throw new Error(`smes-presentation: missing ${sel}`);
  return el;
}
const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));
const lg = (v: number): number => Math.log10(Math.max(v, 1e-9));
const esc = (s: string): string =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const usd = (m: number, d = 1): string => `${m < 0 ? '−' : ''}$${Math.abs(m).toFixed(d)}M`;
const signedUsd = (m: number): string => `${m < 0 ? '−' : '+'}$${Math.abs(m).toFixed(1)}M`;
const sig = (n: number): string => (n >= 100 ? n.toFixed(0) : n >= 1 ? n.toFixed(1) : n.toFixed(2));
const thousands = (n: number): string => n.toLocaleString('en-US', { maximumFractionDigits: n < 10 ? 1 : 0 });

function niceScale(max: number, maxTicks = 6): { step: number; top: number } {
  const mag = 10 ** Math.floor(Math.log10(max / maxTicks));
  for (const m of [1, 2, 5, 10]) {
    const step = m * mag;
    if (Math.ceil(max / step) <= maxTicks) return { step, top: Math.ceil(max / step) * step };
  }
  return { step: 10 * mag, top: Math.ceil(max / (10 * mag)) * 10 * mag };
}

function pathOf(xs: readonly number[], ys: readonly number[]): string {
  return xs.map((x, i) => `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${at(ys, i).toFixed(1)}`).join('');
}

function markRadios(group: ParentNode, isOn: (b: HTMLElement) => boolean): void {
  group.querySelectorAll<HTMLElement>('[role="radio"]').forEach((b) => {
    const on = isOn(b);
    b.setAttribute('aria-checked', String(on));
    b.classList.toggle('is-on', on);
  });
}

function paintRange(el: HTMLInputElement): void {
  const min = Number(el.min);
  const max = Number(el.max);
  el.style.setProperty('--pct', `${((Number(el.value) - min) / (max - min)) * 100}%`);
}

function redraw(path: SVGElement): void {
  path.classList.remove('sp-draw');
  void path.getBoundingClientRect();
  path.classList.add('sp-draw');
}

const idxOf = (b: Element): number => Number(b.getAttribute('data-idx'));

/* ───────────── Slide 1 · duty ───────────── */
function buildDuty(c: Ctx): void {
  let idx = CENTRAL_ROW;
  const G = { w: 640, h: 360, l: 46, r: 70, t: 22, b: 36 };
  const pw = G.w - G.l - G.r;
  const ph = G.h - G.t - G.b;

  c.controls.innerHTML = `
    <div class="sp-field"><span class="sp-label" id="sp-duty-l">Operating point</span>
      <div class="sp-seg" role="radiogroup" aria-labelledby="sp-duty-l">
        <button type="button" role="radio" data-idx="${CENTRAL_ROW}">0.2 Hz central</button>
        <button type="button" role="radio" data-idx="${ERCOT_ROW}">0.05 Hz ERCOT-compliant</button>
      </div></div>
    <div class="sp-field"><span class="sp-label">Corner frequency <output data-fc></output></span>
      <input class="sp-range" type="range" min="0" max="6" step="1" value="${idx}" aria-label="Corner frequency"></div>`;
  c.stage.innerHTML = `
    <figure class="sp-fig">
      <svg class="sp-svg" viewBox="0 0 ${G.w} ${G.h}" role="img" aria-label="Cluster load and filtered grid draw over time, with the 10 MW compliance band">
        <g class="sp-grid" data-axes></g>
        <rect class="sp-band" data-band x="${G.l}" width="${pw}" rx="3"></rect>
        <text class="sp-lbl--accent" data-band-lbl x="${G.l + 8}">10 MW ERCOT band</text>
        <path class="sp-area" data-area></path>
        <path class="sp-curve sp-curve--load" data-load pathLength="1"></path>
        <path class="sp-curve sp-curve--grid" data-gridc pathLength="1"></path>
        <g aria-hidden="true"><line class="sp-scan" data-scan y1="${G.t}" y2="${G.t + ph}"></line><circle class="sp-dot" data-dot r="5"></circle></g>
        <text data-load-lbl x="${G.l + pw + 8}">Cluster load</text>
        <text class="sp-lbl--accent" data-grid-lbl x="${G.l + pw + 8}">Grid draw</text>
      </svg>
      <figcaption class="sp-cap" data-readout aria-hidden="true">&nbsp;</figcaption>
    </figure>`;

  const axes = q<SVGGElement>(c.stage, '[data-axes]');
  const band = q<SVGRectElement>(c.stage, '[data-band]');
  const bandLbl = q<SVGTextElement>(c.stage, '[data-band-lbl]');
  const area = q<SVGPathElement>(c.stage, '[data-area]');
  const load = q<SVGPathElement>(c.stage, '[data-load]');
  const gridc = q<SVGPathElement>(c.stage, '[data-gridc]');
  const scan = q<SVGLineElement>(c.stage, '[data-scan]');
  const dot = q<SVGCircleElement>(c.stage, '[data-dot]');
  const loadLbl = q<SVGTextElement>(c.stage, '[data-load-lbl]');
  const gridLbl = q<SVGTextElement>(c.stage, '[data-grid-lbl]');
  const readout = q(c.stage, '[data-readout]');
  const slider = q<HTMLInputElement>(c.controls, 'input');
  const fcOut = q(c.controls, '[data-fc]');
  const seg = q(c.controls, '[role="radiogroup"]');

  const live = { xs: [] as number[], gy: [] as number[], store: [] as number[], t: [] as number[] };
  let lastTxt = '';
  const step = (now: number): void => {
    const n = live.xs.length;
    if (n === 0) return;
    const i = Math.min(n - 1, Math.floor(((now / 1000 / 9) % 1) * n));
    const x = at(live.xs, i).toFixed(1);
    scan.setAttribute('x1', x);
    scan.setAttribute('x2', x);
    dot.setAttribute('cx', x);
    dot.setAttribute('cy', at(live.gy, i).toFixed(1));
    area.style.opacity = String(0.7 + 0.3 * Math.sin(now / 520));
    const s = at(live.store, i);
    const txt = `t = ${at(live.t, i).toFixed(1)} s · store ${s >= 0 ? 'discharging' : 'charging'} ${Math.abs(s).toFixed(1)} MW`;
    if (txt !== lastTxt) {
      readout.textContent = txt;
      lastTxt = txt;
    }
  };

  const update = (): void => {
    const row = at(CORNER_ROWS, idx);
    const tr = simulateClusterTrace(row.fcHz, 12, 0.05);
    const total = at(tr.timeS, tr.timeS.length - 1);
    const { step: ts, top } = niceScale(Math.max(...tr.loadMW, ...tr.gridMW) * 1.05);
    const X = (t: number): number => G.l + (t / total) * pw;
    const Y = (v: number): number => G.t + (1 - v / top) * ph;
    let g = '';
    for (let i = 0; i * ts <= top + 1e-9; i++) {
      const y = Y(i * ts).toFixed(1);
      g += `<line class="${i === 0 ? 'sp-axis0' : ''}" x1="${G.l}" x2="${G.l + pw}" y1="${y}" y2="${y}"></line><text x="${G.l - 8}" y="${Number(y) + 4}" text-anchor="end">${i * ts}</text>`;
    }
    for (let t = 0; t <= total + 1e-9; t += 2) {
      g += `<text x="${X(t).toFixed(1)}" y="${G.t + ph + 20}" text-anchor="middle">${t} s</text>`;
    }
    g += `<text x="${G.l - 8}" y="${G.t - 8}" text-anchor="end">MW</text>`;
    axes.innerHTML = g;

    const xs = tr.timeS.map(X);
    const ly = tr.loadMW.map(Y);
    const gy = tr.gridMW.map(Y);
    const mean = tr.gridMW.reduce((a, b) => a + b, 0) / tr.gridMW.length;
    band.setAttribute('y', Y(mean + 5).toFixed(1));
    band.setAttribute('height', (Y(mean - 5) - Y(mean + 5)).toFixed(1));
    bandLbl.setAttribute('y', (Y(mean + 5) - 6).toFixed(1));
    const back = xs.map((x, i) => `L${x.toFixed(1)},${at(gy, i).toFixed(1)}`).reverse().join('');
    area.setAttribute('d', `${pathOf(xs, ly)}${back}Z`);
    load.setAttribute('d', pathOf(xs, ly));
    gridc.setAttribute('d', pathOf(xs, gy));
    redraw(load);
    redraw(gridc);
    const lastL = at(ly, ly.length - 1);
    const lastG = at(gy, gy.length - 1);
    loadLbl.setAttribute('y', (lastL + 4).toFixed(1));
    gridLbl.setAttribute('y', (Math.abs(lastG - lastL) < 14 ? lastL + 18 : lastG + 4).toFixed(1));
    live.xs = xs;
    live.gy = gy;
    live.store = tr.storeMW;
    live.t = tr.timeS;
    step(c.reduced() ? 3000 : performance.now());

    slider.value = String(idx);
    paintRange(slider);
    fcOut.textContent = `${row.fcHz} Hz`;
    markRadios(seg, (b) => idxOf(b) === idx);
    c.kpi.count(
      row.energyMJ,
      (n) => `${n.toFixed(1)} MJ`,
      `<span>Peak <b>${sig(row.peakMW)} MW</b></span><span>Grid ripple <b>${sig(row.gridRippleMW)} MW</b></span>
       <span class="sp-badge ${row.compliant10MW ? 'is-pass' : 'is-fail'}">${row.compliant10MW ? 'Passes 10 MW' : 'Fails 10 MW'}</span>`,
    );
  };

  slider.addEventListener('input', () => { idx = clamp(Number(slider.value), 0, CORNER_ROWS.length - 1); update(); }, { signal: c.signal });
  seg.addEventListener('click', (e) => {
    const b = e.target instanceof Element ? e.target.closest('[role="radio"]') : null;
    if (b) { idx = idxOf(b); update(); }
  }, { signal: c.signal });
  c.setCta(() => ({ ...DEFAULT_EXPLORER_SCENARIO, fcHz: at(CORNER_ROWS, idx).fcHz }));
  update();
  if (!c.reduced()) c.tick((now) => { step(now); return true; });
}

/* ───────────── Slide 2 · converter floor ───────────── */
function buildFloor(c: Ctx): void {
  const axisM = Math.ceil(Math.max(SUPERCAP_M, ...TAPE_PRICE_STOPS.map((s) => s.totalM)) / 5) * 5;
  let tapeIdx = 3;
  let halved = false;
  let ready = false;
  const axisTicks = Array.from({ length: axisM / 5 + 1 }, (_, i) => `<span>$${i * 5}M</span>`).join('');

  c.controls.innerHTML = `
    <div class="sp-field"><span class="sp-label">Tape price <output data-price></output></span>
      <input class="sp-range" type="range" min="0" max="4" step="1" value="${tapeIdx}" aria-label="Tape price"></div>
    <label class="sp-check"><input type="checkbox" data-halved><span class="sp-check__box"></span><span>2035 tape, steel and cryo halved</span></label>`;
  c.stage.innerHTML = `
    <section class="sp-card">
      <header class="sp-card__h"><h3>Installed cost by option</h3><span class="sp-note" data-verdict aria-live="polite"></span></header>
      <div class="sp-plot" style="--x:${SUPERCAP_M / axisM}">
        <div class="sp-thresh"><span>Supercapacitor ${usd(SUPERCAP_M)}</span></div>
        <div class="sp-b"><div class="sp-b__h"><span>REBCO toroid SMES</span><b data-total></b></div>
          <div class="sp-track"><i class="sp-fill sp-fill--conv" data-conv></i><i class="sp-fill sp-fill--mag" data-mag></i></div>
          <div class="sp-legend"><span class="k">Converter + controls <b>${usd(CONVERTER_M)}</b></span><span class="k mag">Magnet <b data-magv></b></span></div></div>
        <div class="sp-b"><div class="sp-b__h"><span>Supercapacitor bank</span><b>${usd(SUPERCAP_M)}</b></div>
          <div class="sp-track"><i class="sp-fill sp-fill--cap" data-cap></i></div></div>
      </div>
      <div class="sp-axis" aria-hidden="true">${axisTicks}</div>
    </section>
    <section class="sp-strip" aria-label="Architecture comparison">
      <div><h4>Split</h4><p>Storage sits beside the load path; the grid sees only the low-pass output.</p></div>
      <div><h4>Whole</h4><p>One store carries the full cluster duty, so converter and magnet scale together.</p></div>
      <div><h4>DC bus</h4><p>A shared DC bus removes a conversion stage, but the converter floor remains.</p></div>
    </section>`;

  const slider = q<HTMLInputElement>(c.controls, 'input[type="range"]');
  const check = q<HTMLInputElement>(c.controls, '[data-halved]');
  const priceOut = q(c.controls, '[data-price]');
  const conv = q(c.stage, '[data-conv]');
  const mag = q(c.stage, '[data-mag]');
  const cap = q(c.stage, '[data-cap]');
  const totalEl = q(c.stage, '[data-total]');
  const magv = q(c.stage, '[data-magv]');
  const verdict = q(c.stage, '[data-verdict]');

  const update = (): void => {
    const stop = halved ? at(TAPE_PRICE_STOPS, 6) : at(TAPE_PRICE_STOPS, tapeIdx);
    const total = stop.totalM;
    const magnet = Math.max(0, total - CONVERTER_M);
    const k = ready ? 1 : 0;
    conv.style.setProperty('--w', String((CONVERTER_M / axisM) * k));
    mag.style.setProperty('--o', String(CONVERTER_M / axisM));
    mag.style.setProperty('--w', String((magnet / axisM) * k));
    cap.style.setProperty('--w', String((SUPERCAP_M / axisM) * k));
    totalEl.textContent = usd(total);
    magv.textContent = usd(magnet);
    priceOut.textContent = halved ? '2035 halved case' : `$${at(TAPE_PRICE_STOPS, tapeIdx).priceUSDm}/m`;
    const diff = total - SUPERCAP_M;
    verdict.textContent = diff > 0 ? `${usd(diff)} above the supercapacitor bank` : `${usd(-diff)} below the supercapacitor bank`;
    paintRange(slider);
    c.kpi.count(total, (n) => usd(n), `<span>Converter <b>${usd(CONVERTER_M)}</b></span><span>Magnet <b>${usd(magnet)}</b></span>`);
  };

  slider.addEventListener('input', () => { tapeIdx = clamp(Number(slider.value), 0, 4); update(); }, { signal: c.signal });
  check.addEventListener('change', () => { halved = check.checked; update(); }, { signal: c.signal });
  c.setCta(() => ({ ...DEFAULT_EXPLORER_SCENARIO, tapePriceUSDm: at(TAPE_PRICE_STOPS, tapeIdx).priceUSDm }));
  update();
  c.after(() => { ready = true; update(); });
}

/* ───────────── Slide 3 · built-magnet gap ───────────── */
type Basis = 'bottom' | 'low' | 'median' | 'high';

function buildGap(c: Ctx): void {
  const G = { w: 640, h: 380, l: 54, r: 22, t: 16, b: 38 };
  const pw = G.w - G.l - G.r;
  const ph = G.h - G.t - G.b;
  const E_MIN = 10;
  const E_MAX = 1000;
  const pts = [...BUILT_MAGNET_ROWS]
    .sort((a, b) => a.energyMJ - b.energyMJ)
    .filter((r, i, arr) => i === 0 || r.energyMJ !== at(arr, i - 1).energyMJ);
  const interp = (key: 'bottomUpM' | 'breakEvenM', e: number): number => {
    if (pts.length === 1) return at(pts, 0)[key];
    let i = 0;
    while (i < pts.length - 2 && e > at(pts, i + 1).energyMJ) i++;
    const a = at(pts, i);
    const b = at(pts, i + 1);
    const t = clamp((Math.log(e) - Math.log(a.energyMJ)) / (Math.log(b.energyMJ) - Math.log(a.energyMJ)), 0, 1);
    const la = Math.log(Math.max(a[key], 1e-6));
    const lb = Math.log(Math.max(b[key], 1e-6));
    return Math.exp(la + t * (lb - la));
  };
  const samples = Array.from({ length: 61 }, (_, i) => E_MIN * 100 ** (i / 60));
  const vals = samples.flatMap((e) => {
    const bd = greenStraussBuiltMagnetBandM(e);
    return [bd.low, bd.high, interp('bottomUpM', e), interp('breakEvenM', e)];
  }).filter((v) => v > 0);
  const dLo = Math.floor(lg(Math.min(...vals)));
  const dHi = Math.max(Math.ceil(lg(Math.max(...vals))), dLo + 1);
  const X = (e: number): number => G.l + ((lg(e) - 1) / 2) * pw;
  const Y = (v: number): number => G.t + (1 - (lg(v) - dLo) / (dHi - dLo)) * ph;

  let energy = at(CORNER_ROWS, CENTRAL_ROW).energyMJ;
  let basis: Basis = 'median';

  let grid = '';
  for (let d = dLo; d <= dHi; d++) {
    const y = Y(10 ** d).toFixed(1);
    grid += `<line x1="${G.l}" x2="${G.l + pw}" y1="${y}" y2="${y}"></line><text x="${G.l - 8}" y="${Number(y) + 4}" text-anchor="end">$${10 ** d}M</text>`;
  }
  for (const e of [10, 100, 1000]) {
    const x = X(e).toFixed(1);
    grid += `<line x1="${x}" x2="${x}" y1="${G.t}" y2="${G.t + ph}"></line><text x="${x}" y="${G.t + ph + 20}" text-anchor="middle">${e} MJ</text>`;
  }
  const bands = samples.map((e) => greenStraussBuiltMagnetBandM(e));
  const xs = samples.map(X);
  const hi = bands.map((b) => Y(b.high));
  const lo = bands.map((b) => Y(b.low));
  const ribbon = `${pathOf(xs, hi)}${xs.map((x, i) => `L${x.toFixed(1)},${at(lo, i).toFixed(1)}`).reverse().join('')}Z`;
  const medP = pathOf(xs, bands.map((b) => Y(b.median)));
  const buP = pathOf(xs, samples.map((e) => Y(interp('bottomUpM', e))));
  const buDots = pts
    .filter((r) => r.energyMJ >= E_MIN && r.energyMJ <= E_MAX)
    .map((r) => `<circle class="sp-bu-dot" cx="${X(r.energyMJ).toFixed(1)}" cy="${Y(r.bottomUpM).toFixed(1)}" r="3.5"></circle>`).join('');
  const endY = (k: 'high' | 'median' | 'low'): number => Y(at(bands, bands.length - 1)[k]);

  c.controls.innerHTML = `
    <div class="sp-field"><span class="sp-label">Stored energy <output data-eout></output></span>
      <input class="sp-range" type="range" min="0" max="1000" step="1" aria-label="Stored energy (log scale)"></div>
    <div class="sp-inline"><input class="sp-num" type="number" min="${E_MIN}" max="${E_MAX}" step="0.1" aria-label="Stored energy in MJ"><span class="sp-note">MJ</span></div>
    <div class="sp-chips" role="radiogroup" aria-label="Cost basis">
      <button type="button" class="sp-chip" role="radio" data-b="bottom">Bottom-up</button>
      <button type="button" class="sp-chip" role="radio" data-b="low">5 %</button>
      <button type="button" class="sp-chip" role="radio" data-b="median">Median</button>
      <button type="button" class="sp-chip" role="radio" data-b="high">95 %</button>
    </div>`;
  c.stage.innerHTML = `
    <figure class="sp-fig">
      <svg class="sp-svg" viewBox="0 0 ${G.w} ${G.h}" role="img" aria-label="Green–Strauss built-magnet cost against stored energy, with 5 to 95 percent ribbon">
        <g class="sp-grid">${grid}</g>
        <path class="sp-ribbon" d="${ribbon}"></path>
        <path class="sp-bu" d="${buP}"></path>${buDots}
        <path class="sp-med sp-draw" d="${medP}" pathLength="1"></path>
        <text class="sp-lbl--accent" x="${G.l + pw - 4}" y="${endY('median') + 14}" text-anchor="end">Median</text>
        <text x="${G.l + pw - 4}" y="${endY('high') - 6}" text-anchor="end">95 %</text>
        <text x="${G.l + pw - 4}" y="${endY('low') + 16}" text-anchor="end">5 %</text>
        <line class="sp-hair sp-glide" data-be x1="${G.l}" x2="${G.l + pw}" y1="0" y2="0"></line>
        <text class="sp-glide sp-lbl--ink" data-be-lbl x="${G.l + 6}" y="-6">break-even</text>
        <line class="sp-hair sp-glide" data-gx x1="0" x2="0" y1="${G.t}" y2="${G.t + ph}"></line>
        <g class="sp-reticle sp-glide" data-ret><circle r="8"></circle><circle r="2.8"></circle><text class="sp-lbl--ink" data-rl x="12" y="-12"></text></g>
      </svg>
    </figure>
    <div class="sp-hero" aria-live="polite" data-hero></div>`;

  const slider = q<HTMLInputElement>(c.controls, 'input[type="range"]');
  const num = q<HTMLInputElement>(c.controls, 'input[type="number"]');
  const eout = q(c.controls, '[data-eout]');
  const chips = q(c.controls, '[role="radiogroup"]');
  const be = q<SVGLineElement>(c.stage, '[data-be]');
  const beLbl = q<SVGTextElement>(c.stage, '[data-be-lbl]');
  const gx = q<SVGLineElement>(c.stage, '[data-gx]');
  const ret = q<SVGGElement>(c.stage, '[data-ret]');
  const rl = q<SVGTextElement>(c.stage, '[data-rl]');
  const hero = q(c.stage, '[data-hero]');

  const update = (from: 'slider' | 'num' | 'chip' | 'init'): void => {
    const bd = greenStraussBuiltMagnetBandM(energy);
    const bottom = interp('bottomUpM', energy);
    const value = basis === 'bottom' ? bottom : bd[basis];
    const built = basis === 'bottom' ? bd.median : value;
    const x = X(energy);
    const y = Y(value);
    ret.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
    gx.style.transform = `translate(${x.toFixed(1)}px, 0)`;
    const beY = Y(interp('breakEvenM', energy));
    be.style.transform = `translate(0, ${beY.toFixed(1)}px)`;
    beLbl.style.transform = `translate(0, ${beY.toFixed(1)}px)`;
    const flip = x > G.l + pw * 0.6;
    rl.setAttribute('text-anchor', flip ? 'end' : 'start');
    rl.setAttribute('x', flip ? '-12' : '12');
    rl.textContent = usd(value);
    if (from !== 'slider') slider.value = String(Math.round((1000 * lg(energy / E_MIN)) / 2));
    if (from !== 'num') num.value = energy.toFixed(1);
    paintRange(slider);
    eout.textContent = `${sig(energy)} MJ`;
    markRadios(chips, (b) => b.getAttribute('data-b') === basis);
    const buTotal = nbtiSystemTotalM(bottom);
    const builtTotal = nbtiSystemTotalM(built);
    hero.innerHTML = `<b>${usd(buTotal)}</b><span>bottom-up</span><b>${usd(builtTotal)}</b><span>built-magnet ${basis === 'bottom' ? 'median' : basis === 'median' ? 'median' : basis === 'low' ? '5 %' : '95 %'}</span>`;
    c.kpi.count(builtTotal, (n) => usd(n), `<span>vs <b>${usd(buTotal)}</b> bottom-up</span><span><b>${(builtTotal / Math.max(buTotal, 1e-9)).toFixed(1)}×</b></span>`);
  };

  slider.addEventListener('input', () => { energy = E_MIN * 100 ** (Number(slider.value) / 1000); update('slider'); }, { signal: c.signal });
  num.addEventListener('input', () => {
    const v = Number(num.value);
    if (Number.isFinite(v) && v >= E_MIN && v <= E_MAX) { energy = v; update('num'); }
  }, { signal: c.signal });
  num.addEventListener('change', () => {
    const v = Number(num.value);
    energy = Number.isFinite(v) ? clamp(v, E_MIN, E_MAX) : energy;
    update('init');
  }, { signal: c.signal });
  chips.addEventListener('click', (e) => {
    const b = e.target instanceof Element ? e.target.closest('[data-b]') : null;
    const k = b?.getAttribute('data-b');
    if (k === 'bottom' || k === 'low' || k === 'median' || k === 'high') { basis = k; update('chip'); }
  }, { signal: c.signal });
  c.setCta(() => ({ ...DEFAULT_EXPLORER_SCENARIO, costBasis: 'built-median' }));
  c.kpi.text('', '', 'System total, built-magnet basis');
  update('init');
}

/* ───────────── Slide 4 · field + contact time ───────────── */
function buildLimits(c: Ctx): void {
  let fi = FIELD_SCALING_ROWS.length - 1;
  let ti = NI_TAU_ROWS.length - 1;
  let ready = false;
  const ref = at(CORNER_ROWS, CENTRAL_ROW);
  const energy = ref.energyMJ;
  const tauCross = energy / (2 * ref.peakMW);
  const allKW = FIELD_SCALING_ROWS.flatMap((r) => [r.wall4mmKW, r.wall12mmKW, r.striatedKW]).filter((v) => v > 0);
  const kLo = Math.floor(lg(Math.min(...allKW)));
  const kHi = Math.max(Math.ceil(lg(Math.max(...allKW))), kLo + 1);
  const kw = (v: number): number => clamp((lg(v) - kLo) / (kHi - kLo), 0.015, 1);

  const G = { w: 560, h: 290, l: 48, r: 16, t: 14, b: 34 };
  const pw = G.w - G.l - G.r;
  const ph = G.h - G.t - G.b;
  const pAt = (tau: number): number => energy / (2 * tau);
  const pLo = Math.floor(lg(pAt(100)));
  const pHi = Math.max(Math.ceil(lg(pAt(0.01))), pLo + 1);
  const X = (tau: number): number => G.l + ((lg(tau) + 2) / 4) * pw;
  const Y = (p: number): number => G.t + (1 - (lg(p) - pLo) / (pHi - pLo)) * ph;
  let grid = '';
  for (let d = pLo; d <= pHi; d++) {
    const y = Y(10 ** d).toFixed(1);
    grid += `<line x1="${G.l}" x2="${G.l + pw}" y1="${y}" y2="${y}"></line><text x="${G.l - 8}" y="${Number(y) + 4}" text-anchor="end">${10 ** d} MW</text>`;
  }
  for (let d = -2; d <= 2; d++) {
    const x = X(10 ** d).toFixed(1);
    grid += `<line x1="${x}" x2="${x}" y1="${G.t}" y2="${G.t + ph}"></line><text x="${x}" y="${G.t + ph + 20}" text-anchor="middle">${10 ** d} s</text>`;
  }
  const taus = Array.from({ length: 61 }, (_, i) => 0.01 * 10000 ** (i / 60));
  const curve = pathOf(taus.map(X), taus.map((t) => Y(pAt(t))));
  const yPeak = Y(ref.peakMW).toFixed(1);

  c.controls.innerHTML = `
    <div class="sp-field"><span class="sp-label" id="sp-field-l">Peak field</span>
      <div class="sp-chips" role="radiogroup" aria-labelledby="sp-field-l">
        ${FIELD_SCALING_ROWS.map((r, i) => `<button type="button" class="sp-chip" role="radio" data-idx="${i}">${r.fieldT} T</button>`).join('')}
      </div></div>
    <div class="sp-field"><span class="sp-label">Contact time constant <output data-tau></output></span>
      <input class="sp-range" type="range" min="0" max="4" step="1" value="${ti}" aria-label="Contact time constant"></div>`;
  c.stage.innerHTML = `
    <section class="sp-card">
      <header class="sp-card__h"><h3>Wall power to hold the field</h3><span class="sp-note" data-ratio></span></header>
      ${['Plain 4 mm', 'Plain 12 mm', 'Striated'].map((l, i) => `
        <div class="sp-row" data-r="${i}"><span class="sp-row__l">${l}</span><div class="sp-track"><i class="sp-fill ${i === 2 ? 'sp-fill--hot' : 'sp-fill--mag'}" data-f></i></div><b class="sp-row__v" data-v></b></div>`).join('')}
      <span class="sp-note" data-field-meta></span>
    </section>
    <section class="sp-card">
      <header class="sp-card__h"><h3>Bypass cliff · P<sub>max</sub> = E / (2τ<sub>c</sub>)</h3><span class="sp-note">crosses at ${tauCross.toFixed(2)} s</span></header>
      <svg class="sp-svg" viewBox="0 0 ${G.w} ${G.h}" role="img" aria-label="Maximum deliverable power against contact time constant, log-log">
        <g class="sp-grid">${grid}</g>
        <line class="sp-hair" x1="${G.l}" x2="${G.l + pw}" y1="${yPeak}" y2="${yPeak}"></line>
        <text class="sp-lbl--ink" x="${G.l + pw - 4}" y="${Number(yPeak) - 6}" text-anchor="end">cluster peak ${sig(ref.peakMW)} MW</text>
        <path class="sp-med sp-draw" d="${curve}" pathLength="1"></path>
        <circle cx="${X(tauCross).toFixed(1)}" cy="${yPeak}" r="5" fill="none" stroke="#ecebe6" stroke-width="1.5"></circle>
        <text class="sp-lbl--ink" x="${X(tauCross).toFixed(1)}" y="${Number(yPeak) + 22}" text-anchor="middle">${tauCross.toFixed(2)} s</text>
        <g class="sp-reticle sp-glide" data-mk><circle r="8"></circle><circle r="2.8"></circle></g>
      </svg>
      <div class="sp-ringrow">
        <svg class="sp-svg" viewBox="0 0 160 160" role="img" aria-label="Bypass current ring"><circle class="sp-ring__base" cx="80" cy="80" r="52"></circle><circle class="sp-ring__glow" data-glow cx="80" cy="80" r="52"></circle><g data-dots></g></svg>
        <div class="sp-meterbox"><strong data-und></strong>
          <meter class="sp-meter" min="0" max="100" value="${at(NI_TAU_ROWS, ti).undeliveredPercent}" aria-label="Undelivered energy"></meter>
          <span data-tau-meta></span></div>
      </div>
    </section>`;

  const chips = q(c.controls, '[role="radiogroup"]');
  const slider = q<HTMLInputElement>(c.controls, 'input[type="range"]');
  const tauOut = q(c.controls, '[data-tau]');
  const ratioEl = q(c.stage, '[data-ratio]');
  const meta = q(c.stage, '[data-field-meta]');
  const mk = q<SVGGElement>(c.stage, '[data-mk]');
  const meter = q<HTMLMeterElement>(c.stage, 'meter');
  const und = q(c.stage, '[data-und]');
  const tauMeta = q(c.stage, '[data-tau-meta]');
  const glow = q<SVGCircleElement>(c.stage, '[data-glow]');
  const dotsG = q<SVGGElement>(c.stage, '[data-dots]');
  const N_DOTS = 10;
  dotsG.innerHTML = Array.from({ length: N_DOTS }, () => '<circle r="3" fill="var(--ap-accent)"></circle>').join('');
  const dots = Array.from(dotsG.querySelectorAll('circle'));
  const rows = Array.from(c.stage.querySelectorAll<HTMLElement>('[data-r]'));
  const state = { heat: 0, ang: 0, last: 0 };

  const ringStep = (now: number): void => {
    const dt = state.last === 0 ? 0 : Math.min(0.05, (now - state.last) / 1000);
    state.last = now;
    state.ang += dt * (0.8 + 5 * state.heat);
    const pulse = 0.5 + 0.5 * Math.sin(now / (650 - 420 * state.heat));
    dots.forEach((d, i) => {
      const a = state.ang + (i / N_DOTS) * Math.PI * 2;
      d.setAttribute('cx', (80 + 52 * Math.cos(a)).toFixed(1));
      d.setAttribute('cy', (80 + 52 * Math.sin(a)).toFixed(1));
      d.setAttribute('r', (2.4 + 1.6 * state.heat * pulse + (i % 3 === 0 ? 0.8 : 0)).toFixed(2));
      d.setAttribute('fill', `rgb(${Math.round(217 + 38 * state.heat)},${Math.round(141 + 73 * state.heat)},${Math.round(74 + 86 * state.heat)})`);
    });
    glow.setAttribute('stroke', 'var(--ap-accent)');
    glow.setAttribute('stroke-opacity', (0.25 + 0.5 * state.heat * pulse).toFixed(2));
    glow.setAttribute('stroke-width', (2 + 5 * state.heat * pulse).toFixed(1));
  };

  const update = (): void => {
    const f = at(FIELD_SCALING_ROWS, fi);
    const f0 = at(FIELD_SCALING_ROWS, 0);
    const vals = [f.wall4mmKW, f.wall12mmKW, f.striatedKW];
    rows.forEach((r, i) => {
      q(r, '[data-f]').style.setProperty('--w', String(ready ? kw(at(vals, i)) : 0));
      q(r, '[data-v]').textContent = `${thousands(at(vals, i))} kW`;
    });
    ratioEl.textContent = fi === 0 ? 'baseline' : `×${Math.round(f.wall4mmKW / f0.wall4mmKW)} vs ${f0.fieldT} T`;
    meta.textContent = `R ${sig(f.radiusM)} m · cold ${thousands(f.coldW)} W · electricity ${usd(f.electricityM)}`;
    markRadios(chips, (b) => idxOf(b) === fi);
    c.kpi.count(f.wall4mmKW, (n) => `${thousands(n)} kW`, `<span>at <b>${f.fieldT} T</b>, plain 4 mm wall</span>`);

    const n = at(NI_TAU_ROWS, ti);
    const tx = X(n.tauS);
    mk.style.transform = `translate(${tx.toFixed(1)}px, ${Y(pAt(n.tauS)).toFixed(1)}px)`;
    slider.value = String(ti);
    paintRange(slider);
    tauOut.textContent = `${n.tauS} s`;
    meter.setAttribute('value', String(n.undeliveredPercent));
    meter.value = n.undeliveredPercent;
    und.textContent = `${n.undeliveredPercent} % undelivered`;
    tauMeta.textContent = `loss ${sig(n.lossPercent)} % · requires ${sig(n.requiredMJ)} MJ`;
    state.heat = clamp(n.undeliveredPercent / 100, 0, 1);
    ringStep(c.reduced() ? 1 : performance.now());
  };

  chips.addEventListener('click', (e) => {
    const b = e.target instanceof Element ? e.target.closest('[role="radio"]') : null;
    if (b) { fi = idxOf(b); update(); }
  }, { signal: c.signal });
  slider.addEventListener('input', () => { ti = clamp(Number(slider.value), 0, NI_TAU_ROWS.length - 1); update(); }, { signal: c.signal });
  c.kpi.text('', '', 'Plain 4 mm wall power');
  update();
  c.after(() => { ready = true; update(); });
  if (!c.reduced()) c.tick((now) => { ringStep(now); return true; });
}

/* ───────────── Slide 5 · frontier ───────────── */
type Mode = 'bottom' | 'low' | 'median';

function buildFrontier(c: Ctx): void {
  const { priceBins, rows, all } = FRONTIER_600;
  const maxV = Math.max(...rows.flatMap((r) => [...r.bottomUp, r.low, r.median, r.pooled]), all.bottomUp, all.low, all.median);
  const P = (v: number): number => v * (maxV <= 1 ? 100 : 1);
  const pct = (v: number): string => `${Math.round(P(v))} %`;
  const isCliff = (mw: number, ci: number): boolean => mw >= 100 && mw <= 200 && ci === priceBins.length - 1;
  let mode: Mode = 'bottom';

  c.controls.innerHTML = `
    <div class="sp-field"><span class="sp-label" id="sp-mode-l">View</span>
      <div class="sp-seg" role="group" aria-labelledby="sp-mode-l">
        <button type="button" data-m="bottom">Bottom-up</button>
        <button type="button" data-m="low">5 % quantile</button>
        <button type="button" data-m="median">Median</button>
      </div></div>`;
  c.stage.innerHTML = `
    <div class="sp-table-wrap"><table class="smes-frontier"><caption class="sp-sr">Win rate by facility size and tape price</caption><thead></thead><tbody></tbody></table></div>
    <div class="sp-inspect" aria-live="polite" data-ins></div>
    <p class="sp-foot">All 600 samples · bottom-up ${pct(all.bottomUp)} · 5 % quantile ${pct(all.low)} · median ${pct(all.median)}</p>`;

  const seg = q(c.controls, '[role="group"]');
  const thead = q(c.stage, 'thead');
  const tbody = q(c.stage, 'tbody');
  const ins = q(c.stage, '[data-ins]');

  const inspect = (ri: number, ci: number): void => {
    const r = at(rows, ri);
    const bin = mode === 'bottom' ? esc(at(priceBins, ci)) : 'All prices';
    const v = mode === 'bottom' ? at(r.bottomUp, ci) : mode === 'low' ? r.low : r.median;
    const what = mode === 'bottom' ? 'Bottom-up win rate' : mode === 'low' ? '5 % quantile of the win rate' : 'Median win rate';
    ins.innerHTML = `<span>${r.facilityMW} MW · ${bin}</span><strong>${pct(v)}</strong><p>${what}. Pooled across prices: ${pct(r.pooled)}.</p>`;
  };

  const renderTable = (): void => {
    thead.innerHTML = `<tr><th scope="col">Facility</th>${mode === 'bottom' ? priceBins.map((b) => `<th scope="col">${esc(b)}</th>`).join('') : '<th scope="col">All prices</th>'}</tr>`;
    tbody.innerHTML = rows.map((r, ri) => {
      const cells = mode === 'bottom' ? r.bottomUp : [mode === 'low' ? r.low : r.median];
      return `<tr><th scope="row">${r.facilityMW} MW</th>${cells.map((v, ci) => {
        const cliff = mode === 'bottom' && isCliff(r.facilityMW, ci);
        return `<td><button type="button" class="sp-cell${cliff ? ' is-cliff' : ''}" data-r="${ri}" data-c="${ci}" style="--v:${(clamp(P(v), 0, 100) / 100).toFixed(3)};--i:${ri * 4 + ci}">${Math.round(P(v))}</button></td>`;
      }).join('')}</tr>`;
    }).join('');
    seg.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.getAttribute('data-m') === mode)));
    const cliff = rows.flatMap((r) => (mode === 'bottom' ? r.bottomUp.filter((_, ci) => isCliff(r.facilityMW, ci)) : []));
    if (mode === 'bottom' && cliff.length > 0) {
      c.kpi.text(`${Math.round(P(Math.min(...cliff)))}–${Math.round(P(Math.max(...cliff)))} %`, '<span>highlighted cells, 100–200 MW at the top price bin</span>', 'Win-rate cliff');
    } else if (mode === 'bottom') {
      c.kpi.text(pct(all.bottomUp), '<span>all 600 samples</span>', 'Bottom-up win rate');
    } else {
      c.kpi.text(pct(mode === 'low' ? all.low : all.median), '<span>all 600 samples</span>', mode === 'low' ? '5 % quantile win rate' : 'Median win rate');
    }
    const firstCliff = tbody.querySelector<HTMLElement>('.is-cliff');
    inspect(Number(firstCliff?.getAttribute('data-r') ?? 0), Number(firstCliff?.getAttribute('data-c') ?? 0));
  };

  const hover = (e: Event): void => {
    const cell = e.target instanceof Element ? e.target.closest('.sp-cell') : null;
    if (cell) inspect(Number(cell.getAttribute('data-r')), Number(cell.getAttribute('data-c')));
  };
  tbody.addEventListener('mouseover', hover, { signal: c.signal });
  tbody.addEventListener('focusin', hover, { signal: c.signal });
  seg.addEventListener('click', (e) => {
    const b = e.target instanceof Element ? e.target.closest('[data-m]') : null;
    const m = b?.getAttribute('data-m');
    if (m === 'bottom' || m === 'low' || m === 'median') { mode = m; renderTable(); }
  }, { signal: c.signal });
  renderTable();
}

/* ───────────── Slide 6 · pathways ───────────── */
function buildPathways(c: Ctx): void {
  let rowIdx = CENTRAL_ROW;
  let drop = 10;
  let ready = false;
  const maxM = 28;
  const magnetM = at(TAPE_PRICE_STOPS, 3).totalM - CONVERTER_M;
  const rings = [62, 76, 90, 104];
  const CIRC_R = 44;

  c.controls.innerHTML = `
    <div class="sp-field"><span class="sp-label">Shield current drop <output data-drop></output></span>
      <input class="sp-range" type="range" min="0" max="30" step="1" value="${drop}" aria-label="Shield current drop"></div>`;
  c.stage.innerHTML = `
    <section class="sp-card">
      <header class="sp-card__h"><h3>800 VDC shared bus</h3>
        <select class="sp-select" aria-label="Duty"><option value="${CENTRAL_ROW}">Central · ${at(CORNER_ROWS, CENTRAL_ROW).fcHz} Hz</option><option value="${ERCOT_ROW}">ERCOT · ${at(CORNER_ROWS, ERCOT_ROW).fcHz} Hz</option></select></header>
      ${['NbTi SMES', 'Supercapacitor', 'REBCO toroid'].map((l) => `<div class="sp-row" data-b><span class="sp-row__l">${l}</span><div class="sp-track"><i class="sp-fill sp-fill--mag" data-f></i></div><b class="sp-row__v" data-v></b></div>`).join('')}
    </section>
    <section class="sp-card">
      <header class="sp-card__h"><h3>Existing cryoplant</h3><span class="sp-note">${usd(CRYO_SHARED_M)} of ${usd(magnetM)} already exists</span></header>
      <div class="sp-track" style="height:22px"><i class="sp-fill sp-fill--conv" data-cm></i><i class="sp-fill sp-fill--hot" data-cc></i></div>
      <div class="sp-legend"><span class="k">Magnet system <b>${usd(magnetM)}</b></span><span class="k mag">Shared cryoplant <b>${usd(CRYO_SHARED_M)}</b></span></div>
    </section>
    <section class="sp-card">
      <header class="sp-card__h"><h3>Habitat radiation shield</h3></header>
      <div class="sp-shield">
        <svg class="sp-svg" viewBox="0 0 240 240" role="img" aria-label="Concentric toroidal shield rings and energy-release arc">
          ${rings.map((r, i) => `<circle class="sp-out" data-ring="${i}" cx="120" cy="120" r="${r}"></circle>`).join('')}
          <circle class="sp-in-track" cx="120" cy="120" r="${CIRC_R}"></circle>
          <circle class="sp-in" data-arc cx="120" cy="120" r="${CIRC_R}" pathLength="100" stroke-dasharray="0 100" transform="rotate(-90 120 120)"></circle>
          <circle cx="120" cy="120" r="12" fill="#14181e" stroke="#343b46"></circle>
        </svg>
        <div class="sp-shield__key"><span>Energy released <b data-er></b></span><span>Bending power kept <b data-bp></b></span><span class="sp-note">Inner arc: energy dumped. Outer rings: bending field kept.</span></div>
      </div>
    </section>`;

  const slider = q<HTMLInputElement>(c.controls, 'input');
  const dropOut = q(c.controls, '[data-drop]');
  const select = q<HTMLSelectElement>(c.stage, 'select');
  const busRows = Array.from(c.stage.querySelectorAll<HTMLElement>('[data-b]'));
  const cm = q(c.stage, '[data-cm]');
  const cc = q(c.stage, '[data-cc]');
  const arc = q<SVGCircleElement>(c.stage, '[data-arc]');
  const ringEls = Array.from(c.stage.querySelectorAll<SVGCircleElement>('[data-ring]'));
  const erEl = q(c.stage, '[data-er]');
  const bpEl = q(c.stage, '[data-bp]');
  const live = { retained: 1 };

  const pulse = (now: number): void => {
    ringEls.forEach((el, i) => {
      const s = Math.sin(now / 780 - i * 0.8);
      el.setAttribute('r', (at(rings, i) + 2.5 * s).toFixed(2));
      el.setAttribute('stroke-opacity', (clamp(live.retained, 0.05, 1) * (0.85 - i * 0.16) * (0.75 + 0.25 * s)).toFixed(3));
    });
  };

  const update = (): void => {
    const ercot = rowIdx === ERCOT_ROW;
    const vals = ercot ? [11.1, 10.2, 26.8] : [9.6, 9.5, 18.5];
    const best = Math.min(...vals);
    busRows.forEach((r, i) => {
      q(r, '[data-f]').style.setProperty('--w', String(ready ? at(vals, i) / maxM : 0));
      q(r, '[data-v]').textContent = usd(at(vals, i));
      r.classList.toggle('is-best', at(vals, i) === best);
    });
    cm.style.setProperty('--w', String(ready ? 1 - CRYO_SHARED_M / magnetM : 0));
    cc.style.setProperty('--o', String(1 - CRYO_SHARED_M / magnetM));
    cc.style.setProperty('--w', String(ready ? CRYO_SHARED_M / magnetM : 0));

    const sr = shieldRelease(drop / 100);
    live.retained = sr.bendingPowerRetained;
    arc.setAttribute('stroke-dasharray', `${(clamp(sr.energyReleasedFraction, 0, 1) * 100).toFixed(1)} 100`);
    erEl.textContent = `${(sr.energyReleasedFraction * 100).toFixed(1)} %`;
    bpEl.textContent = `${(sr.bendingPowerRetained * 100).toFixed(1)} %`;
    dropOut.textContent = `${drop} %`;
    paintRange(slider);
    c.kpi.count(sr.energyReleasedFraction * 100, (n) => `${n.toFixed(1)} %`, `<span>of stored energy at a <b>${drop} %</b> current drop</span><span>bending kept <b>${(sr.bendingPowerRetained * 100).toFixed(1)} %</b></span>`);
    pulse(c.reduced() ? 0 : performance.now());
  };

  slider.addEventListener('input', () => { drop = clamp(Number(slider.value), 0, 30); update(); }, { signal: c.signal });
  select.addEventListener('change', () => { rowIdx = Number(select.value); update(); }, { signal: c.signal });
  c.setCta(() => ({ ...DEFAULT_EXPLORER_SCENARIO, bus: 'dc', fcHz: at(CORNER_ROWS, rowIdx).fcHz }));
  c.kpi.text('', '', 'Energy released by the shield');
  select.value = String(rowIdx);
  update();
  c.after(() => { ready = true; update(); });
  if (!c.reduced()) c.tick((now) => { pulse(now); return true; });
}

/* ───────────── Slide 7 · decision ───────────── */
function buildDecision(c: Ctx): void {
  const { lowM, medianM, highM, cheaperPercent, samples } = NBTI_MINUS_SUPERCAP;
  const span = highM - lowM;
  const pos = (v: number): number => ((v - lowM) / span) * 100;
  let sel = 0;

  c.stage.innerHTML = `
    <ol class="sp-ledger" role="radiogroup" aria-label="Decisive measurements">
      ${DECISION_MEASUREMENTS.map((m, i) => `<li><button type="button" role="radio" aria-checked="false" data-idx="${i}"><span class="sp-ledger__n">${i + 1}</span><span>${esc(m.label)}<em>${esc(m.threshold)}</em></span></button></li>`).join('')}
    </ol>
    <div class="sp-ubar" style="--z:${pos(0).toFixed(2)}%;--m:${pos(medianM).toFixed(2)}%" role="img" aria-label="NbTi minus supercapacitor cost, ${usd(lowM)} to ${usd(highM)}">
      <span class="sp-ubar__zero"><span>0 · parity</span></span><span class="sp-ubar__med"></span>
      <span class="sp-ubar__t sp-ubar__t--lo">${signedUsd(lowM)}</span>
      <span class="sp-ubar__t" style="left:${pos(medianM).toFixed(2)}%">median ${signedUsd(medianM)}</span>
      <span class="sp-ubar__t sp-ubar__t--hi">${signedUsd(highM)}</span>
      <span class="sp-needle" data-needle></span>
    </div>
    <div class="sp-detail" data-detail aria-live="polite"></div>`;

  const group = q(c.stage, '[role="radiogroup"]');
  const needle = q(c.stage, '[data-needle]');
  const detail = q(c.stage, '[data-detail]');

  // smes-data has no per-measurement outcome, so the needle sweeps from the low end to the pooled median.
  const select = (i: number, animate: boolean): void => {
    sel = clamp(i, 0, DECISION_MEASUREMENTS.length - 1);
    const m = at(DECISION_MEASUREMENTS, sel);
    markRadios(group, (b) => idxOf(b) === sel);
    detail.innerHTML = `<strong>${esc(m.label)}</strong><p><b>Threshold:</b> ${esc(m.threshold)}</p><p>${esc(m.detail)}</p>`;
    needle.style.transition = 'none';
    needle.style.setProperty('--n', animate && !c.reduced() ? '0%' : `${pos(medianM)}%`);
    void needle.getBoundingClientRect();
    needle.style.transition = '';
    c.after(() => needle.style.setProperty('--n', `${pos(medianM)}%`));
  };

  group.addEventListener('click', (e) => {
    const b = e.target instanceof Element ? e.target.closest('[role="radio"]') : null;
    if (b) select(idxOf(b), true);
  }, { signal: c.signal });
  group.addEventListener('keydown', (e) => {
    const d = e.key === 'ArrowDown' || e.key === 'ArrowRight' ? 1 : e.key === 'ArrowUp' || e.key === 'ArrowLeft' ? -1 : 0;
    if (d === 0) return;
    e.preventDefault();
    select(sel + d, true);
    q<HTMLElement>(group, `[data-idx="${sel}"]`).focus();
  }, { signal: c.signal });

  c.kpi.count(medianM, (n) => signedUsd(n), `<span>range <b>${signedUsd(lowM)} to ${signedUsd(highM)}</b></span><span>cheaper in <b>${cheaperPercent} %</b> of ${samples} samples</span>`);
  select(0, true);
}

const SLIDES: readonly SlideDef[] = [
  {
    label: 'Duty', eyebrow: 'The duty', title: 'The 1.2-second problem', cta: true,
    thesis: 'A 20 MW training cluster swings its load faster than a grid can follow. Storage absorbs the difference, and the corner frequency sets how much energy that takes.',
    kpiLabel: 'Energy range to store', build: buildDuty,
    notes: [
      'Grid draw is the cluster load through a low-pass filter at the corner frequency <code>f<sub>c</sub></code>.',
      'Store power = load − grid; the energy range is the swing of its running integral.',
      'Compliance test: grid ripple at or below 10 MW.',
    ],
    prov: 'CORNER_ROWS and simulateClusterTrace, §3–§8 of the analysis.',
  },
  {
    label: 'Floor', eyebrow: 'The floor', title: 'The converter floor', cta: true,
    thesis: 'Cheaper tape shrinks the magnet but not the converter. Converters and controls set a floor that stays above the supercapacitor bank.',
    kpiLabel: 'REBCO toroid system total', build: buildFloor,
    notes: [
      '<code>total = converter + controls + magnet</code>; the converter share does not move with tape price.',
      'Magnet cost in the chart is <code>total − converter</code> at each tape-price stop.',
      'The halved case is the 2035 stop for tape, steel and cryo.',
    ],
    prov: 'TAPE_PRICE_STOPS, §3–§8 of the analysis.',
  },
  {
    label: 'Gap', eyebrow: 'The gap', title: 'The built-magnet reality gap', cta: true,
    thesis: 'Magnets that have been built cost more than a bottom-up tape estimate predicts. Move stored energy along the Green–Strauss band to see the gap.',
    kpiLabel: 'System total, built-magnet basis', build: buildGap,
    notes: [
      'Both axes are logarithmic: energy from 10 to 1,000 MJ, cost in $M.',
      'The ribbon is the 5 %–95 % band; the bright line is the median.',
      'Bottom-up values between table rows are interpolated log-log.',
    ],
    prov: 'BUILT_MAGNET_ROWS and greenStraussBuiltMagnetBandM, §3–§8 of the analysis.',
  },
  {
    label: 'Limits', eyebrow: 'The limits', title: 'Why 25 T coils fail here', cta: false,
    thesis: 'Higher fields multiply wall power, and slow contact leaves a bypass current that cannot deliver. Both push 25 T coils out of this duty.',
    kpiLabel: 'Plain 4 mm wall power', build: buildLimits,
    notes: [
      '<code>P<sub>max</sub> = E / (2τ<sub>c</sub>)</code> bounds the power a no-insulation coil can deliver.',
      'The cliff is where that curve crosses the cluster peak.',
      'Wall-power bars share one logarithmic axis.',
    ],
    prov: 'FIELD_SCALING_ROWS and NI_TAU_ROWS, §3–§8 of the analysis.',
  },
  {
    label: 'Frontier', eyebrow: 'The frontier', title: 'The 600-sample economic frontier', cta: false,
    thesis: 'Across 600 sampled cases the wins concentrate at large facilities and high prices. Switch views and inspect any cell.',
    kpiLabel: 'Win-rate cliff', build: buildFrontier,
    notes: [
      'Cells show the share of samples where NbTi beats the supercapacitor bank.',
      'The 5 % quantile and median views pool across price bins.',
    ],
    prov: 'FRONTIER_600, §3–§8 of the analysis.',
  },
  {
    label: 'Pathways', eyebrow: 'The pathways', title: 'Three real pathways where the gap closes', cta: true,
    thesis: 'Shared infrastructure is where the economics can turn: a common DC bus, a cryoplant that already exists, and a shield where energy release is the point.',
    kpiLabel: 'Energy released by the shield', build: buildPathways,
    notes: [
      'Bus bars compare storage options at the selected duty on one axis.',
      'The cryoplant bar shows the part of the magnet system that is already paid for.',
      'The shield arcs come from <code>shieldRelease(drop)</code>.',
    ],
    prov: 'CORNER_ROWS, TAPE_PRICE_STOPS and shieldRelease, §3–§8 of the analysis.',
  },
  {
    label: 'Decision', eyebrow: 'The decision', title: 'Four measurements that decide it', cta: false,
    thesis: 'The sign of the NbTi-minus-supercapacitor difference rests on four measurements. Select one to read its threshold against the uncertainty range.',
    kpiLabel: 'Median NbTi minus supercapacitor', build: buildDecision,
    notes: [
      'Bar range and median come from the 200-sample uncertainty run.',
      'The needle marks the pooled median; the table has no per-measurement outcome.',
    ],
    prov: 'DECISION_MEASUREMENTS and NBTI_MINUS_SUPERCAP, §3–§8 of the analysis.',
  },
];

export function mountSmesPresentation(host: HTMLElement, onApplyScenario: (scenario: ExplorerScenario) => void): () => void {
  const root = new AbortController();
  const { signal } = root;
  const reduced = (): boolean => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let slide = 0;
  let notesOpen = false;
  let slideAc: AbortController | null = null;
  let raf = 0;
  const ticks = new Set<Tick>();

  const frame = (now: number): void => {
    raf = 0;
    for (const t of [...ticks]) if (!t(now)) ticks.delete(t);
    if (ticks.size > 0) raf = requestAnimationFrame(frame);
  };
  const addTick = (t: Tick): void => {
    ticks.add(t);
    if (raf === 0) raf = requestAnimationFrame(frame);
  };
  const stopAll = (): void => {
    ticks.clear();
    if (raf !== 0) cancelAnimationFrame(raf);
    raf = 0;
  };

  host.innerHTML = `
    <section class="sp-deck" aria-roledescription="presentation" aria-label="Economic possibilities of SMES">
      <div class="sp-progress" aria-hidden="true"><i data-progress></i></div>
      <header class="sp-top">
        <nav class="sp-rail" aria-label="Presentation progress">
          ${SLIDES.map((s, i) => `<button type="button" class="sp-pill" data-slide="${i}" aria-label="Slide ${i + 1}: ${esc(s.title)}"><span class="sp-pill__n">${String(i + 1).padStart(2, '0')}</span><span class="sp-pill__t">${esc(s.label)}</span></button>`).join('')}
        </nav>
        <div class="sp-meta"><span class="sp-count" data-count></span><button type="button" class="sp-ghost" data-notes-btn aria-expanded="false" aria-controls="sp-notes"></button></div>
      </header>
      <div class="sp-body"><div class="sp-copy" data-copy></div><div class="sp-stage" data-stage></div></div>
      <div class="sp-notes" id="sp-notes" data-open="false" data-notes></div>
      <footer class="sp-foot-bar">
        <div class="sp-nav"><button type="button" class="sp-ghost" data-prev>← Previous</button><button type="button" class="sp-ghost" data-next>Next →</button></div>
        <span class="sp-hint">← → navigate · 1–7 jump · N notes</span>
      </footer>
    </section>`;

  const copy = q(host, '[data-copy]');
  const stage = q(host, '[data-stage]');
  const progress = q(host, '[data-progress]');
  const count = q(host, '[data-count]');
  const notesBtn = q<HTMLButtonElement>(host, '[data-notes-btn]');
  const notes = q(host, '[data-notes]');
  const prev = q<HTMLButtonElement>(host, '[data-prev]');
  const next = q<HTMLButtonElement>(host, '[data-next]');
  const pills = Array.from(host.querySelectorAll<HTMLButtonElement>('nav[aria-label="Presentation progress"] button[data-slide]'));

  const syncChrome = (): void => {
    const def = at(SLIDES, slide);
    pills.forEach((p, i) => {
      if (i === slide) p.setAttribute('aria-current', 'step');
      else p.removeAttribute('aria-current');
    });
    at(pills, slide).scrollIntoView({ block: 'nearest', inline: 'nearest' });
    progress.style.setProperty('--p', String((slide + 1) / SLIDE_COUNT));
    count.textContent = `${String(slide + 1).padStart(2, '0')} / ${String(SLIDE_COUNT).padStart(2, '0')}`;
    prev.disabled = slide === 0;
    next.disabled = slide === SLIDE_COUNT - 1;
    notesBtn.textContent = `Notes (${def.notes.length})`;
    notes.innerHTML = `<div class="sp-notes__in"><div class="sp-notes__grid">
      <section><h3>Equations and method</h3><ul>${def.notes.map((n) => `<li>${n}</li>`).join('')}</ul></section>
      <section><h3>Provenance</h3><p>${def.prov}</p><a href="#deep">Uncertainties</a></section></div></div>`;
  };

  const setNotes = (open: boolean): void => {
    notesOpen = open;
    notes.setAttribute('data-open', String(open));
    notesBtn.setAttribute('aria-expanded', String(open));
  };

  const render = (): void => {
    stopAll();
    slideAc?.abort();
    const ac = new AbortController();
    slideAc = ac;
    const def = at(SLIDES, slide);
    copy.innerHTML = `
      <p class="sp-eyebrow">${String(slide + 1).padStart(2, '0')} / ${String(SLIDE_COUNT).padStart(2, '0')} · ${esc(def.eyebrow)}</p>
      <h2 class="sp-title">${esc(def.title)}</h2>
      <p class="sp-thesis">${esc(def.thesis)}</p>
      <div class="sp-kpi"><span class="sp-kpi__label" data-kl>${esc(def.kpiLabel)}</span><strong class="sp-kpi__value" data-kv aria-live="polite">—</strong><div class="sp-kpi__sub" data-ks></div></div>
      <div class="sp-controls" data-controls></div>
      ${def.cta ? '<button type="button" class="sp-cta" data-cta>Explore this case →</button>' : ''}`;
    stage.innerHTML = '';
    stage.style.animation = 'none';
    void stage.getBoundingClientRect();
    stage.style.animation = '';

    const kl = q(copy, '[data-kl]');
    const kv = q(copy, '[data-kv]');
    const ks = q(copy, '[data-ks]');
    let shown = 0;
    let token = 0;
    const kpi: Kpi = {
      text(value, sub, label) {
        token++;
        kv.textContent = value || '—';
        ks.innerHTML = sub;
        if (label !== undefined) kl.textContent = label;
      },
      count(value, format, sub) {
        const mine = ++token;
        ks.innerHTML = sub;
        const from = shown;
        shown = value;
        if (reduced() || from === value) {
          kv.textContent = format(value);
          return;
        }
        const t0 = performance.now();
        addTick((now) => {
          if (mine !== token) return false;
          const k = clamp((now - t0) / 520, 0, 1);
          kv.textContent = format(from + (value - from) * (1 - (1 - k) ** 3));
          return k < 1;
        });
      },
    };

    let buildScenario: (() => ExplorerScenario) | null = null;
    const ctx: Ctx = {
      controls: q(copy, '[data-controls]'),
      stage,
      signal: ac.signal,
      kpi,
      setCta: (b) => { buildScenario = b; },
      tick: addTick,
      after: (fn) => {
        let n = 0;
        addTick(() => {
          n++;
          if (n < 2) return true;
          fn();
          return false;
        });
      },
      reduced,
    };
    copy.querySelector('[data-cta]')?.addEventListener('click', () => {
      if (buildScenario) onApplyScenario(buildScenario());
    }, { signal: ac.signal });

    def.build(ctx);
    host.querySelectorAll<HTMLInputElement>('.sp-range').forEach((r) => {
      paintRange(r);
      r.addEventListener('input', () => paintRange(r), { signal: ac.signal });
    });
    syncChrome();
  };

  const go = (target: number): void => {
    const n = clamp(Math.round(target), 0, SLIDE_COUNT - 1);
    if (n === slide) return;
    slide = n;
    window.history.replaceState(window.history.state, '', `#win-${n + 1}`);
    render();
  };

  const hashSlide = (): number | null => {
    const m = /^#win-([1-7])$/.exec(window.location.hash);
    return m?.[1] ? Number(m[1]) - 1 : null;
  };

  pills.forEach((p) => p.addEventListener('click', () => go(Number(p.getAttribute('data-slide'))), { signal }));
  prev.addEventListener('click', () => go(slide - 1), { signal });
  next.addEventListener('click', () => go(slide + 1), { signal });
  notesBtn.addEventListener('click', () => setNotes(!notesOpen), { signal });

  window.addEventListener('keydown', (e) => {
    if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || !host.isConnected) return;
    const t = e.target instanceof Element ? e.target : null;
    const editable = t?.closest('input, select, textarea, [contenteditable="true"], [role="radiogroup"]') != null;
    const paging = e.key === 'PageDown' || e.key === 'PageUp';
    if (editable && !paging) return;
    let handled = true;
    if (e.key === 'ArrowRight' || e.key === 'PageDown') go(slide + 1);
    else if (e.key === 'ArrowLeft' || e.key === 'PageUp') go(slide - 1);
    else if (e.key === 'Home') go(0);
    else if (e.key === 'End') go(SLIDE_COUNT - 1);
    else if (/^[1-7]$/.test(e.key)) go(Number(e.key) - 1);
    else if (e.key === 'n' || e.key === 'N') setNotes(!notesOpen);
    else handled = false;
    if (handled) e.preventDefault();
  }, { signal });

  window.addEventListener('hashchange', () => {
    const n = hashSlide();
    if (n !== null) go(n);
  }, { signal });

  slide = hashSlide() ?? 0;
  render();

  return () => {
    root.abort();
    slideAc?.abort();
    stopAll();
    host.replaceChildren();
  };
}
