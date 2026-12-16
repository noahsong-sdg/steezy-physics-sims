/**
 * Beam-Driven Fusion Study Entry Point (/beam-fusion.html)
 * Obsidian 3D engineering workbench:
 *  - Calm 3D stage (4 lenses top-left, compact View popover + Reset top-right, Space+drag pan)
 *  - Physics-coupled 3D target thermal glow, KV beam envelope, molecular leakage, and SOTA FX
 *  - Draggable sidebar resizer (shared mountInspectorResizer)
 *  - 4 consolidated WAI-ARIA tabs: Explore (6 causal bottleneck chapters + all 18 parts) · Live Lab · SOTA · Scope & Trust
 */
import '../../platform/shell/tokens.css';
import '../../platform/shell/shell.css';
import './beam-fusion.css';

import {STATIC_KATEX} from 'virtual:beam-fusion-katex';
import {mountAtomShell} from '../../platform/shell/shell.js';
import {mountInspectorResizer} from '../../platform/workspace/inspector.js';
import {
  createAcceleratorStage,
  type AcceleratorStageHandle,
  type ClipAxis,
  type StageLens,
  type StageModelId,
  type StageState,
} from './accelerator-stage.js';
import {CHAPTERS, SUBSYSTEMS, SUBSYSTEM_BY_ID, type WalkthroughChapter} from './chapters.js';
import {
  renderChapterChart,
  renderControlArchitectureSvg,
  renderCrossSectionStoppingChart,
  renderFrontierChart,
} from './charts.js';
import {IPR_SPECS} from './ipr-data.js';
import {
  DEFAULT_OPERATING_POINT,
  evaluateAccelerator,
  type AcceleratorOperatingPoint,
  type AcceleratorSimulationResult,
  type DesorptionRegime,
} from './ipr-physics.js';
import {
  COMMISSIONING_STAGES,
  SOTA_ALTERNATIVES,
  SOTA_BY_ID,
  type SotaId,
} from './sota-alternatives.js';
import {
  DEFAULT_SOTA_PARAMS,
  SOTA_SLIDERS,
  evaluateSota,
  type SotaSliderSpec,
} from './sota-physics.js';

type RailTab = 'explore' | 'lab' | 'sota' | 'scope';
type ExploreMode = 'chapter' | 'part';

const RAIL_TABS: readonly RailTab[] = ['explore', 'lab', 'sota', 'scope'];
const MASTERY_STORAGE_KEY = 'atom-planetarium:beam-fusion-mastered:v1';
const VALID_CHAPTER_IDS = new Set(CHAPTERS.map(c => c.id));

const SOTA_BOTTLENECK_MAP: Record<SotaId, string> = {
  'gas-target': '200 °C TiT Cliff',
  'liquid-lit': 'High-Z Ti Stopping',
  'rfq-linac': '300 kV DC Ceiling',
  'sic-hvps': '15×15 m Air Hall',
  'halbach-pm': '30 kVA HV Deck',
  'spin-polarized': 'σ_DT Ceiling',
};

function loadMasteredChapters(): Set<string> {
  const set = new Set<string>();
  try {
    const raw = globalThis.localStorage?.getItem(MASTERY_STORAGE_KEY);
    if (!raw) return set;
    const parsed: unknown = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      for (const id of parsed) {
        if (typeof id === 'string' && VALID_CHAPTER_IDS.has(id)) set.add(id);
      }
    }
  } catch {
    // Ignore storage errors (private browsing / restricted environment)
  }
  return set;
}

function saveMasteredChapters(set: ReadonlySet<string>) {
  try {
    globalThis.localStorage?.setItem(MASTERY_STORAGE_KEY, JSON.stringify([...set]));
  } catch {
    // Ignore storage errors
  }
}

const shellHost = document.getElementById('atom-shell')!;
mountAtomShell(shellHost, {active: 'source', siblings: ['centrifuge', 'source']});

const root = document.getElementById('beam-fusion-workbench')!;

let activeTab: RailTab = 'explore';
let exploreMode: ExploreMode = 'chapter';
let activeModel: StageModelId = 'ipr';
let chapterIdx = 0;
let selectedId: string | null = CHAPTERS[0].focusId;
let selectedSotaPartId: string | null = null;
let isolateSelected = false;
let explodeAmount = 0;
let clipAxis: ClipAxis = 'none';
let clipValue = 0.52;
let lens: StageLens = 'hardware';
let showCallouts = true;
let paused = false;

let op: AcceleratorOperatingPoint = {...DEFAULT_OPERATING_POINT};
const masteredChapters = loadMasteredChapters();
const answeredOption = new Map<string, number>();

const sotaParams: Record<SotaId, Record<string, number>> = {
  'gas-target': {...DEFAULT_SOTA_PARAMS['gas-target']},
  'liquid-lit': {...DEFAULT_SOTA_PARAMS['liquid-lit']},
  'rfq-linac': {...DEFAULT_SOTA_PARAMS['rfq-linac']},
  'sic-hvps': {...DEFAULT_SOTA_PARAMS['sic-hvps']},
  'halbach-pm': {...DEFAULT_SOTA_PARAMS['halbach-pm']},
  'spin-polarized': {...DEFAULT_SOTA_PARAMS['spin-polarized']},
};

root.innerHTML = `
  <section class="bf-stage-col" aria-label="Interactive 3D accelerator model">
    <div class="bf-stage-hud-top">
      <div id="bf-lens-group" class="bf-lens-group" role="group" aria-label="3D physics lens">
        <button type="button" class="bf-chip-btn is-active" data-lens="hardware">Hardware</button>
        <button type="button" class="bf-chip-btn" data-lens="potential">HV Potential</button>
        <button type="button" class="bf-chip-btn" data-lens="beam">Beam &amp; D⁺/D₂⁺</button>
        <button type="button" class="bf-chip-btn" data-lens="vacuum">Vacuum &amp; Fiber</button>
      </div>
      <div id="bf-sota-bar" class="bf-lens-group bf-sota-bar" role="group" aria-label="Active SOTA 3D model" hidden>
        <button type="button" class="bf-chip-btn" id="bf-back-ipr">← IPR 2025</button>
        <button type="button" class="bf-chip-btn" id="bf-sota-prev" title="Previous SOTA model">‹</button>
        <span id="bf-sota-bar-label" class="bf-sota-bar-label"></span>
        <button type="button" class="bf-chip-btn" id="bf-sota-next" title="Next SOTA model">›</button>
      </div>
      <div class="bf-tool-group" role="group" aria-label="Viewport menu">
        <button type="button" class="bf-chip-btn" id="bf-btn-view" aria-expanded="false">View ▾</button>
        <button type="button" class="bf-chip-btn" id="bf-btn-reset" title="Reset view (R)">↺</button>
      </div>
    </div>

    <div id="bf-pan-badge" class="bf-pan-badge" hidden>Pan Mode · Drag to move through space</div>

    <div id="bf-view-popover" class="bf-view-popover" hidden>
      <div class="bf-pop-toggles">
        <button type="button" class="bf-chip-btn is-active" id="bf-btn-pins">Pins</button>
        <button type="button" class="bf-chip-btn" id="bf-btn-isolate">Isolate</button>
        <button type="button" class="bf-chip-btn" id="bf-btn-pause">Pause</button>
      </div>
      <div class="bf-pop-row">
        <div class="bf-pop-row-head"><span>Explode Assembly</span><output id="bf-explode-out">0%</output></div>
        <input type="range" id="bf-explode" min="0" max="1" step="0.02" value="0" aria-label="Exploded view factor" />
      </div>
      <div class="bf-pop-row">
        <div class="bf-pop-row-head">
          <span>Cross-Section Slice</span>
          <select id="bf-clip-axis" aria-label="Cross-section clipping axis">
            <option value="none">Off</option>
            <option value="x">Beamline (X)</option>
            <option value="y">Height (Y)</option>
            <option value="z">Lateral (Z)</option>
          </select>
        </div>
        <input type="range" id="bf-clip-val" min="0.05" max="0.95" step="0.01" value="0.52" disabled aria-label="Cross-section slice position" />
      </div>
      <div class="bf-pop-keys">
        <div><span>Move through space</span><span><kbd>Space</kbd> + Drag</span></div>
        <div><span>Step chapters</span><span><kbd>←</kbd> <kbd>→</kbd></span></div>
        <div><span>Lenses / Isolate / Pause</span><span><kbd>1</kbd>–<kbd>4</kbd> <kbd>I</kbd> <kbd>K</kbd></span></div>
      </div>
    </div>

    <div id="bf-stage-host" class="bf-stage-host"></div>

    <div class="bf-stage-hud-bottom">
      <div id="bf-lens-legend" class="bf-lens-legend" aria-live="polite"></div>
      <div class="bf-nav-hint"><kbd>Space</kbd> + drag to move · scroll to zoom</div>
    </div>
  </section>

  <aside id="bf-rail" class="bf-rail" aria-label="Technical guide and controls">
    <div class="bf-rail-meta-bar">
      <h1 class="bf-rail-title">IPR 14-MeV D–T Accelerator · 300 kV</h1>
      <a href="${IPR_SPECS.doi}" target="_blank" rel="noopener">Vala et al. (2025) ↗</a>
    </div>
    <nav class="bf-tabs" role="tablist" aria-label="Workbench modes">
      <button type="button" role="tab" id="bf-tab-explore" class="bf-tab-btn is-active" data-tab="explore" aria-selected="true" aria-controls="bf-rail-body" tabindex="0">Explore</button>
      <button type="button" role="tab" id="bf-tab-lab" class="bf-tab-btn" data-tab="lab" aria-selected="false" aria-controls="bf-rail-body" tabindex="-1">Live Lab</button>
      <button type="button" role="tab" id="bf-tab-sota" class="bf-tab-btn" data-tab="sota" aria-selected="false" aria-controls="bf-rail-body" tabindex="-1">Modern / SOTA</button>
      <button type="button" role="tab" id="bf-tab-scope" class="bf-tab-btn" data-tab="scope" aria-selected="false" aria-controls="bf-rail-body" tabindex="-1">Scope &amp; Trust</button>
    </nav>
    <div id="bf-rail-body" class="bf-rail-body" role="tabpanel" aria-labelledby="bf-tab-explore"></div>
  </aside>
`;

const railEl = document.getElementById('bf-rail')!;
mountInspectorResizer(root, railEl);

const stageHost = document.getElementById('bf-stage-host')!;
const railBody = document.getElementById('bf-rail-body')!;
const legendEl = document.getElementById('bf-lens-legend')!;
const lensGroupEl = document.getElementById('bf-lens-group')!;
const sotaBarEl = document.getElementById('bf-sota-bar')!;
const sotaBarLabel = document.getElementById('bf-sota-bar-label')!;
const backIprBtn = document.getElementById('bf-back-ipr') as HTMLButtonElement;
const sotaPrevBtn = document.getElementById('bf-sota-prev') as HTMLButtonElement;
const sotaNextBtn = document.getElementById('bf-sota-next') as HTMLButtonElement;
const viewBtn = document.getElementById('bf-btn-view') as HTMLButtonElement;
const viewPopover = document.getElementById('bf-view-popover')!;
const panBadge = document.getElementById('bf-pan-badge')!;
const pinsBtn = document.getElementById('bf-btn-pins') as HTMLButtonElement;
const isolateBtn = document.getElementById('bf-btn-isolate') as HTMLButtonElement;
const pauseBtn = document.getElementById('bf-btn-pause') as HTMLButtonElement;
const resetBtn = document.getElementById('bf-btn-reset') as HTMLButtonElement;
const explodeInput = document.getElementById('bf-explode') as HTMLInputElement;
const explodeOut = document.getElementById('bf-explode-out') as HTMLOutputElement;
const clipAxisSelect = document.getElementById('bf-clip-axis') as HTMLSelectElement;
const clipValInput = document.getElementById('bf-clip-val') as HTMLInputElement;

const LENS_LEGENDS: Record<StageLens, string> = {
  hardware: `
    <span><i class="bf-swatch" style="background:#45c8ec"></i>2818 mm laser plane</span>
    <span><i class="bf-swatch" style="background:#b91c1c"></i>350 kV transformers</span>
    <span><i class="bf-swatch" style="background:#facc15"></i>HV floor exclusion</span>
  `,
  potential: `
    <span><i class="bf-swatch" style="background:#f97316"></i>+300 kV HV island</span>
    <span><i class="bf-swatch" style="background:#facc15"></i>150 kV mid-plane</span>
    <span><i class="bf-swatch" style="background:#3b82f6"></i>0 V ground</span>
    <span><i class="bf-swatch" style="background:#fde047"></i>Fiber link</span>
  `,
  beam: `
    <span><i class="bf-swatch" style="background:#f43f8e"></i>2.45 GHz ECRIS</span>
    <span><i class="bf-swatch" style="background:#45c8ec"></i>D⁺ (90° bend)</span>
    <span><i class="bf-swatch" style="background:#f59e0b"></i>D₂⁺/D₃⁺ dump or leak</span>
    <span><i class="bf-swatch" style="background:#ef4444"></i>Target thermal glow</span>
  `,
  vacuum: `
    <span><i class="bf-swatch" style="background:#14b8a6"></i>4× 700 L/s TMP (10⁻⁷ mbar)</span>
    <span><i class="bf-swatch" style="background:#f59e0b"></i>CompactRIO + Fiber</span>
  `,
};

const initialEval = evaluateAccelerator(op);

const stage: AcceleratorStageHandle = createAcceleratorStage(
  stageHost,
  '/models/beam-target.glb',
  {
    lens,
    selectedId,
    isolateSelected,
    explodeAmount,
    clipAxis,
    clipValue,
    massSeparationEnabled: op.massSeparationEnabled,
    accelKV: op.accelKV,
    beamCurrentMA: op.beamCurrentMA,
    rotatingTarget: op.targetMode === 'rotating-tit',
    targetSurfaceTempC: initialEval.targetSurfaceTempC,
    desorptionRegime: initialEval.desorptionRegime,
    beamSpotRadiusMm: initialEval.beamSpotRadiusMm,
    columnTransmission: initialEval.columnTransmission,
    neutronYieldNS: initialEval.neutronYieldNS,
    showCallouts,
    paused,
  },
  {
    onSelect(id) {
      if (activeModel === 'ipr') {
        selectedId = id;
        syncStage();
        if (id) {
          stage.focusComponent(id);
          activeTab = 'explore';
          exploreMode = 'part';
          syncTabs();
          renderRail();
        }
      } else {
        selectedSotaPartId = id;
        syncStage();
        if (id) stage.focusComponent(id);
        activeTab = 'sota';
        syncTabs();
        renderRail();
      }
    },
  },
);

function setActiveModel(next: StageModelId) {
  activeModel = next;
  isolateSelected = false;
  if (next !== 'ipr') {
    const sota = SOTA_BY_ID.get(next);
    selectedSotaPartId = sota?.components[0]?.id ?? null;
  }
  stage.setModel(next);
  syncStage();
  renderRail();
}

function syncStage(): AcceleratorSimulationResult {
  const isIpr = activeModel === 'ipr';
  const simRes = evaluateAccelerator(op);
  const patch: Partial<StageState> = {
    lens,
    selectedId: isIpr ? selectedId : selectedSotaPartId,
    isolateSelected,
    explodeAmount,
    clipAxis,
    clipValue,
    massSeparationEnabled: op.massSeparationEnabled,
    accelKV: op.accelKV,
    beamCurrentMA: op.beamCurrentMA,
    rotatingTarget: op.targetMode === 'rotating-tit',
    targetSurfaceTempC: simRes.targetSurfaceTempC,
    desorptionRegime: simRes.desorptionRegime,
    beamSpotRadiusMm: simRes.beamSpotRadiusMm,
    columnTransmission: simRes.columnTransmission,
    neutronYieldNS: simRes.neutronYieldNS,
    showCallouts,
    paused,
  };
  stage.setState(patch);

  if (activeModel !== 'ipr') {
    const sotaEval = evaluateSota(activeModel, sotaParams[activeModel], simRes, op);
    stage.setSotaFxParams(activeModel, sotaEval.fx);
  }

  lensGroupEl.hidden = !isIpr;
  sotaBarEl.hidden = isIpr;
  if (activeModel === 'ipr') {
    legendEl.innerHTML = LENS_LEGENDS[lens];
  } else {
    const sota = SOTA_BY_ID.get(activeModel);
    const idx = SOTA_ALTERNATIVES.findIndex(s => s.id === activeModel);
    sotaBarLabel.textContent = `${sota?.shortName ?? activeModel} (${idx + 1}/${SOTA_ALTERNATIVES.length})`;
    legendEl.innerHTML = sota?.legendHtml ?? '';
  }
  pinsBtn.classList.toggle('is-active', showCallouts);
  isolateBtn.classList.toggle('is-active', isolateSelected);
  pauseBtn.classList.toggle('is-active', paused);
  pauseBtn.textContent = paused ? 'Play' : 'Pause';
  explodeOut.textContent = `${Math.round(explodeAmount * 100)}%`;
  for (const btn of root.querySelectorAll<HTMLButtonElement>('[data-lens]')) {
    btn.classList.toggle('is-active', btn.dataset.lens === lens);
  }
  return simRes;
}

function syncTabs() {
  for (const btn of root.querySelectorAll<HTMLButtonElement>('[data-tab]')) {
    const active = btn.dataset.tab === activeTab;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-selected', String(active));
    btn.tabIndex = active ? 0 : -1;
  }
  railBody.setAttribute('aria-labelledby', `bf-tab-${activeTab}`);
}

function renderLatex(tex: string): string {
  return STATIC_KATEX[tex] ?? `<code>${tex}</code>`;
}

function fmtSciHtml(v: number): string {
  if (!Number.isFinite(v) || v === 0) return '0';
  const exp = Math.floor(Math.log10(Math.abs(v)));
  if (exp >= -1 && exp <= 3) return v.toFixed(exp < 1 ? 2 : 1);
  const mant = v / Math.pow(10, exp);
  return `${mant.toFixed(2)} × 10<sup>${exp}</sup>`;
}

function formatHalfLife(hours: number): string {
  if (!Number.isFinite(hours)) return '—';
  if (hours < 1) {
    const mins = Math.max(0.5, hours * 60);
    return `${hours.toFixed(2)} h (${mins < 10 ? mins.toFixed(1) : Math.round(mins)} min)`;
  }
  if (hours < 100) return `${hours.toFixed(1)} h`;
  if (hours < 1000) return `${hours.toFixed(0)} h`;
  return '>1000 h';
}

function formatRegimeLabel(regime: DesorptionRegime): string {
  if (regime === 'cliff') return '>200 °C CLIFF';
  if (regime === 'elevated') return 'ELEVATED';
  return 'SAFE';
}

function renderRegimePill(regime: DesorptionRegime): string {
  return `<span class="bf-regime-pill bf-regime-pill--${regime}">${formatRegimeLabel(regime)}</span>`;
}

function formatSotaSliderValue(val: number, spec: SotaSliderSpec): string {
  const decimals = spec.step < 0.05 ? 2 : spec.step < 1 ? 1 : 0;
  return `${val.toFixed(decimals)}${spec.unit ? ` ${spec.unit}` : ''}`;
}

function bind3DFocusLinks(container: HTMLElement) {
  for (const el of container.querySelectorAll<HTMLElement>('[data-focus-3d]')) {
    el.addEventListener('click', () => {
      const targetId = el.dataset.focus3d!;
      const switchedModel = activeModel !== 'ipr';
      if (switchedModel) {
        activeModel = 'ipr';
        stage.setModel('ipr');
      }
      selectedId = targetId;
      syncStage();
      stage.focusComponent(targetId);
      if (switchedModel) renderRail();
    });
  }
}

function goToChapter(idx: number) {
  chapterIdx = Math.max(0, Math.min(CHAPTERS.length - 1, idx));
  exploreMode = 'chapter';
  const ch = CHAPTERS[chapterIdx];
  if (activeModel !== 'ipr') {
    activeModel = 'ipr';
    stage.setModel('ipr');
  }
  selectedId = ch.focusId;
  lens = ch.lens;
  syncStage();
  if (chapterIdx === 0) stage.resetCamera();
  else stage.focusComponent(ch.focusId);
  renderRail();
}

// ==================== EMBEDDED CAUSAL EXPERIMENTS ====================
function renderChapterExperimentShell(ch: WalkthroughChapter): string {
  const kind = ch.embeddedControl;
  if (!kind) return '';

  if (kind === 'accel-kv') {
    return `
      <section class="bf-live-exp" data-exp="accel-kv" aria-label="Interactive beam energy experiment">
        <div class="bf-exp-head">
          <span class="bf-exp-kicker">Try It Live</span>
          <span class="bf-exp-title">Sweep Deuteron Energy Across the 108 keV Peak</span>
        </div>
        <label class="bf-slider-row">
          <span class="bf-slider-top"><span>Beam Energy E₀</span><output id="bf-exp-out-accel">${op.accelKV} kV</output></span>
          <input type="range" id="bf-exp-accel" min="80" max="300" step="5" value="${op.accelKV}" />
        </label>
        <div class="bf-exp-kpis" id="bf-exp-kpis"></div>
      </section>
    `;
  }

  if (kind === 'mass-sep') {
    return `
      <section class="bf-live-exp" data-exp="mass-sep" aria-label="Interactive 90-degree mass separator experiment">
        <div class="bf-exp-head">
          <span class="bf-exp-kicker">Try It Live</span>
          <span class="bf-exp-title">Toggle 90° Dipole Mass Separation</span>
        </div>
        <div class="bf-exp-btn-row">
          <button type="button" id="bf-exp-mass-on" class="bf-btn ${op.massSeparationEnabled ? 'bf-btn--primary' : ''}">90° Sep ON (Pure D⁺)</button>
          <button type="button" id="bf-exp-mass-off" class="bf-btn ${!op.massSeparationEnabled ? 'bf-btn--danger' : ''}">90° Sep OFF (+D₂⁺/D₃⁺ Leak)</button>
        </div>
        <div class="bf-exp-kpis" id="bf-exp-kpis"></div>
      </section>
    `;
  }

  if (kind === 'hv-voltage') {
    return `
      <section class="bf-live-exp" data-exp="hv-voltage" aria-label="Interactive high-voltage grading experiment">
        <div class="bf-exp-head">
          <span class="bf-exp-kicker">Try It Live</span>
          <span class="bf-exp-title">Ramp HV Deck Voltage &amp; Potential Grading</span>
        </div>
        <label class="bf-slider-row">
          <span class="bf-slider-top"><span>HV Deck Potential</span><output id="bf-exp-out-hv">${op.accelKV} kV</output></span>
          <input type="range" id="bf-exp-hv" min="100" max="300" step="5" value="${Math.max(100, op.accelKV)}" />
        </label>
        <div class="bf-exp-btn-row">
          <button type="button" id="bf-exp-hv-lens" class="bf-btn ${lens === 'potential' ? 'bf-btn--primary' : ''}">
            ${lens === 'potential' ? 'HV Potential Lens: Active' : 'Switch to HV Potential Lens'}
          </button>
        </div>
        <div class="bf-exp-kpis" id="bf-exp-kpis"></div>
      </section>
    `;
  }

  if (kind === 'solenoid') {
    return `
      <section class="bf-live-exp" data-exp="solenoid" aria-label="Interactive LEBT optics experiment">
        <div class="bf-exp-head">
          <span class="bf-exp-kicker">Try It Live</span>
          <span class="bf-exp-title">Match LEBT Solenoid &amp; Extraction into NEC Bore</span>
        </div>
        <label class="bf-slider-row">
          <span class="bf-slider-top"><span>LEBT Solenoid Current</span><output id="bf-exp-out-sol">${op.solenoidA} A</output></span>
          <input type="range" id="bf-exp-sol" min="80" max="220" step="2" value="${op.solenoidA}" />
        </label>
        <label class="bf-slider-row">
          <span class="bf-slider-top"><span>Extraction Voltage</span><output id="bf-exp-out-ext">${op.extractionKV} kV</output></span>
          <input type="range" id="bf-exp-ext" min="10" max="40" step="1" value="${op.extractionKV}" />
        </label>
        <div class="bf-exp-kpis" id="bf-exp-kpis"></div>
      </section>
    `;
  }

  if (kind === 'target-mode') {
    return `
      <section class="bf-live-exp" data-exp="target-mode" aria-label="Interactive target mode thermal experiment">
        <div class="bf-exp-head">
          <span class="bf-exp-kicker">Try It Live</span>
          <span class="bf-exp-title">Compare Target Architecture &amp; 200 °C Cliff</span>
        </div>
        <div class="bf-exp-btn-row bf-exp-btn-row--3">
          <button type="button" class="bf-btn ${op.targetMode === 'stationary-tit' ? 'bf-btn--primary' : ''}" data-exp-target="stationary-tit">Stationary 48.6 Ci TiT</button>
          <button type="button" class="bf-btn ${op.targetMode === 'rotating-tit' ? 'bf-btn--primary' : ''}" data-exp-target="rotating-tit">Rotating 270 Ci TiT</button>
          <button type="button" class="bf-btn ${op.targetMode === 'lit-comparison' ? 'bf-btn--primary' : ''}" data-exp-target="lit-comparison">Solid LiT</button>
        </div>
        <div class="bf-exp-kpis" id="bf-exp-kpis"></div>
      </section>
    `;
  }

  // 'sota-jump'
  const pills = SOTA_ALTERNATIVES.map(alt => `
    <button type="button" class="bf-sota-jump-pill" data-exp-sota="${alt.id}">
      <span class="bf-sota-jump-cause">${SOTA_BOTTLENECK_MAP[alt.id]}</span>
      <span class="bf-sota-jump-fix">${alt.shortName}</span>
      <span class="bf-sota-jump-cta">Switch to 3D Stage ↗</span>
    </button>
  `).join('');

  return `
    <section class="bf-live-exp" data-exp="sota-jump" aria-label="Launch SOTA 3D architectures">
      <div class="bf-exp-head">
        <span class="bf-exp-kicker">Try It Live</span>
        <span class="bf-exp-title">Map Each Bottleneck Directly to Its SOTA 3D Fix</span>
      </div>
      <div class="bf-sota-jump-grid">${pills}</div>
    </section>
  `;
}

function updateChapterExperimentInPlace(ch: WalkthroughChapter, simRes?: AcceleratorSimulationResult) {
  const kind = ch.embeddedControl;
  if (!kind) return;
  const res = simRes ?? evaluateAccelerator(op);
  const kpiEl = railBody.querySelector<HTMLElement>('#bf-exp-kpis');

  if (kind === 'accel-kv') {
    const out = railBody.querySelector<HTMLElement>('#bf-exp-out-accel');
    if (out) out.textContent = `${op.accelKV} kV`;
    if (kpiEl) {
      kpiEl.innerHTML = `
        <div class="bf-exp-kpi"><span>Neutron Yield</span><strong>${fmtSciHtml(res.neutronYieldNS)} n/s</strong></div>
        <div class="bf-exp-kpi"><span>Beam Gain Q_beam</span><strong>${fmtSciHtml(res.beamQ)}</strong></div>
        <div class="bf-exp-kpi"><span>CSDA Range</span><strong>${res.stoppingRangeUm.toFixed(2)} µm</strong></div>
      `;
    }
  } else if (kind === 'mass-sep') {
    const onBtn = railBody.querySelector<HTMLButtonElement>('#bf-exp-mass-on');
    const offBtn = railBody.querySelector<HTMLButtonElement>('#bf-exp-mass-off');
    onBtn?.classList.toggle('bf-btn--primary', op.massSeparationEnabled);
    offBtn?.classList.toggle('bf-btn--danger', !op.massSeparationEnabled);
    if (kpiEl) {
      kpiEl.innerHTML = `
        <div class="bf-exp-kpi"><span>Target Heat Penalty</span><strong class="${res.unseparatedHeatPenaltyW > 0 ? 'bf-tone-red' : 'bf-tone-green'}">+${res.unseparatedHeatPenaltyW.toFixed(0)} W</strong></div>
        <div class="bf-exp-kpi"><span>Neutron Yield</span><strong>${fmtSciHtml(res.neutronYieldNS)} n/s</strong></div>
        <div class="bf-exp-kpi"><span>Q_beam Efficiency</span><strong>${fmtSciHtml(res.beamQ)}</strong></div>
      `;
    }
  } else if (kind === 'hv-voltage') {
    const out = railBody.querySelector<HTMLElement>('#bf-exp-out-hv');
    if (out) out.textContent = `${op.accelKV} kV`;
    const lensBtn = railBody.querySelector<HTMLButtonElement>('#bf-exp-hv-lens');
    if (lensBtn) {
      lensBtn.classList.toggle('bf-btn--primary', lens === 'potential');
      lensBtn.textContent = lens === 'potential' ? 'HV Potential Lens: Active' : 'Switch to HV Potential Lens';
    }
    if (kpiEl) {
      kpiEl.innerHTML = `
        <div class="bf-exp-kpi"><span>NEC Stage Step</span><strong>${res.necStageVoltageKV.toFixed(1)} kV/stage</strong></div>
        <div class="bf-exp-kpi"><span>Avg Column Field</span><strong>${res.necAvgFieldKVcm.toFixed(2)} kV/cm</strong></div>
        <div class="bf-exp-kpi"><span>Mid-Plane Ring</span><strong>${(op.accelKV / 2).toFixed(0)} kV</strong></div>
      `;
    }
  } else if (kind === 'solenoid') {
    const outSol = railBody.querySelector<HTMLElement>('#bf-exp-out-sol');
    const outExt = railBody.querySelector<HTMLElement>('#bf-exp-out-ext');
    if (outSol) outSol.textContent = `${op.solenoidA} A`;
    if (outExt) outExt.textContent = `${op.extractionKV} kV`;
    const transPct = res.columnTransmission * 100;
    const transTone = transPct >= 95 ? 'bf-tone-green' : transPct >= 65 ? 'bf-tone-amber' : 'bf-tone-red';
    if (kpiEl) {
      kpiEl.innerHTML = `
        <div class="bf-exp-kpi"><span>Column Transmission</span><strong class="${transTone}">${transPct.toFixed(1)}%</strong></div>
        <div class="bf-exp-kpi"><span>Target Spot Area</span><strong>${res.beamSpotAreaCM2.toFixed(2)} cm²</strong></div>
        <div class="bf-exp-kpi"><span>Delivered Current</span><strong>${res.effectiveBeamCurrentMA.toFixed(1)} mA</strong></div>
      `;
    }
  } else if (kind === 'target-mode') {
    for (const btn of railBody.querySelectorAll<HTMLButtonElement>('[data-exp-target]')) {
      btn.classList.toggle('bf-btn--primary', btn.dataset.expTarget === op.targetMode);
    }
    if (kpiEl) {
      kpiEl.innerHTML = `
        <div class="bf-exp-kpi"><span>Surface Temp</span><strong>${res.targetSurfaceTempC.toFixed(0)} °C ${renderRegimePill(res.desorptionRegime)}</strong></div>
        <div class="bf-exp-kpi"><span>Tritium Half-Life</span><strong>${formatHalfLife(res.targetHalfLifeHours)}</strong></div>
        <div class="bf-exp-kpi"><span>Effective Flux</span><strong>${res.effectiveHeatFluxMWm2.toFixed(1)} MW/m²</strong></div>
      `;
    }
  }

  // Update the chapter chart in-place without tearing down the active input!
  if (ch.chartId) {
    const chartWrap = railBody.querySelector<HTMLElement>('#bf-ch-chart-wrap');
    if (chartWrap) {
      chartWrap.innerHTML = renderChapterChart(ch.chartId, op);
      bind3DFocusLinks(chartWrap);
    }
  }
}

function bindChapterExperiment(ch: WalkthroughChapter) {
  const kind = ch.embeddedControl;
  if (!kind) return;

  if (kind === 'accel-kv') {
    railBody.querySelector<HTMLInputElement>('#bf-exp-accel')?.addEventListener('input', ev => {
      op = {...op, accelKV: Number((ev.target as HTMLInputElement).value)};
      const res = syncStage();
      updateChapterExperimentInPlace(ch, res);
    });
  } else if (kind === 'mass-sep') {
    const setSep = (enabled: boolean) => {
      op = {...op, massSeparationEnabled: enabled};
      lens = 'beam';
      const res = syncStage();
      updateChapterExperimentInPlace(ch, res);
    };
    railBody.querySelector('#bf-exp-mass-on')?.addEventListener('click', () => setSep(true));
    railBody.querySelector('#bf-exp-mass-off')?.addEventListener('click', () => setSep(false));
  } else if (kind === 'hv-voltage') {
    railBody.querySelector<HTMLInputElement>('#bf-exp-hv')?.addEventListener('input', ev => {
      op = {...op, accelKV: Number((ev.target as HTMLInputElement).value)};
      const res = syncStage();
      updateChapterExperimentInPlace(ch, res);
    });
    railBody.querySelector('#bf-exp-hv-lens')?.addEventListener('click', () => {
      lens = lens === 'potential' ? 'hardware' : 'potential';
      const res = syncStage();
      updateChapterExperimentInPlace(ch, res);
    });
  } else if (kind === 'solenoid') {
    railBody.querySelector<HTMLInputElement>('#bf-exp-sol')?.addEventListener('input', ev => {
      op = {...op, solenoidA: Number((ev.target as HTMLInputElement).value)};
      const res = syncStage();
      updateChapterExperimentInPlace(ch, res);
    });
    railBody.querySelector<HTMLInputElement>('#bf-exp-ext')?.addEventListener('input', ev => {
      op = {...op, extractionKV: Number((ev.target as HTMLInputElement).value)};
      const res = syncStage();
      updateChapterExperimentInPlace(ch, res);
    });
  } else if (kind === 'target-mode') {
    for (const btn of railBody.querySelectorAll<HTMLButtonElement>('[data-exp-target]')) {
      btn.addEventListener('click', () => {
        op = {...op, targetMode: btn.dataset.expTarget as AcceleratorOperatingPoint['targetMode']};
        lens = 'beam';
        const res = syncStage();
        updateChapterExperimentInPlace(ch, res);
      });
    }
  } else if (kind === 'sota-jump') {
    for (const btn of railBody.querySelectorAll<HTMLButtonElement>('[data-exp-sota]')) {
      btn.addEventListener('click', () => {
        const sotaId = btn.dataset.expSota as SotaId;
        activeTab = 'sota';
        syncTabs();
        setActiveModel(sotaId);
      });
    }
  }

  updateChapterExperimentInPlace(ch);
}

// ==================== EXPLORE TAB ====================
function renderExplore() {
  railBody.dataset.view = 'explore';
  const ch = CHAPTERS[chapterIdx];
  const dots = CHAPTERS.map((c, idx) => {
    const cls = ['bf-step-dot'];
    if (exploreMode === 'chapter' && idx === chapterIdx) cls.push('is-active');
    if (masteredChapters.has(c.id)) cls.push('is-mastered');
    return `<button type="button" class="${cls.join(' ')}" data-chapter="${idx}" title="${c.step}. ${c.title}">${c.step}</button>`;
  }).join('');

  const partOptions = SUBSYSTEMS.map(s =>
    `<option value="${s.id}" ${s.id === selectedId ? 'selected' : ''}>${s.figNumber} · ${s.name}</option>`,
  ).join('');

  const headerControls = `
    <div class="bf-explore-controls">
      <div class="bf-step-bar">
        <div class="bf-step-pills" aria-label="${CHAPTERS.length}-step causal bottleneck walkthrough">${dots}</div>
        <span class="bf-mastery-badge">${masteredChapters.size}/${CHAPTERS.length} defended</span>
      </div>
      <div class="bf-part-picker-row">
        <select id="bf-part-select" class="bf-part-select" aria-label="Inspect any of the 18 subsystems">
          <option value="" disabled ${!selectedId ? 'selected' : ''}>Jump to any of 18 subsystems…</option>
          ${partOptions}
        </select>
        ${exploreMode === 'part' ? `<button type="button" class="bf-btn" id="bf-back-tour">Step ${ch.step}</button>` : ''}
      </div>
    </div>
  `;

  if (exploreMode === 'part') {
    const active = SUBSYSTEM_BY_ID.get(selectedId ?? '') ?? SUBSYSTEMS[0];
    const specRows = active.specs.map(r => `<tr><th>${r.label}</th><td>${r.value}</td></tr>`).join('');
    const commHtml = COMMISSIONING_STAGES.map(st => `
      <div class="bf-comm-item">
        <div class="bf-comm-head">
          <strong>Stage ${st.stage}: ${st.title}</strong>
          <button type="button" class="bf-mini-btn" data-focus-3d="${st.focusId}">Focus</button>
        </div>
        <div>${st.protocol}</div>
        <div class="bf-comm-result"><strong>Result:</strong> ${st.measuredResult}</div>
      </div>
    `).join('');

    railBody.innerHTML = `
      ${headerControls}
      <span class="bf-potential-pill">${active.figNumber} · ${active.potentialLabel}</span>
      <h2 class="bf-ch-title">${active.name}</h2>
      <p class="bf-prose">${active.summary}</p>
      <table class="bf-spec-table"><tbody>${specRows}</tbody></table>
      <div class="bf-callout bf-callout--choice">
        <h4>Design Rationale</h4>
        <p>${active.designChoice}</p>
      </div>
      <div class="bf-callout bf-callout--failure">
        <h4>Failure Mode</h4>
        <p>${active.failureMode}</p>
      </div>
      <div class="bf-nav-row">
        <button type="button" class="bf-btn" id="bf-inspect-focus">Focus Camera</button>
        <button type="button" class="bf-btn bf-btn--primary" id="bf-inspect-iso">${isolateSelected ? 'Show Whole Machine' : 'Isolate &amp; Ghost Rest'}</button>
      </div>
      <details class="bf-details">
        <summary>5-Stage Installation &amp; Commissioning Sequence (Secs. 3–4)</summary>
        ${commHtml}
      </details>
    `;
  } else {
    const chosen = answeredOption.get(ch.id);
    const optsHtml = ch.defense.options.map((text, idx) => {
      const cls = ['bf-defense-opt'];
      if (chosen !== undefined) {
        if (idx === ch.defense.correctIndex) cls.push('is-correct');
        else if (idx === chosen) cls.push('is-wrong');
      }
      return `<button type="button" class="${cls.join(' ')}" data-defense-opt="${idx}">${text}</button>`;
    }).join('');

    const feedbackHtml = chosen !== undefined
      ? `<p class="bf-defense-feedback"><strong>${chosen === ch.defense.correctIndex ? 'Defended.' : 'Not quite.'}</strong> ${ch.defense.explanation}</p>`
      : '';

    const predictHtml = ch.predictPrompt
      ? `<p class="bf-predict-prompt"><strong>Predict first:</strong> ${ch.predictPrompt}</p>`
      : '';

    railBody.innerHTML = `
      ${headerControls}
      <h2 class="bf-ch-title">${ch.step}. ${ch.title}</h2>
      <p class="bf-ch-sub">${ch.subtitle}</p>
      <p class="bf-prose">${ch.summary}</p>
      <div class="bf-callout bf-callout--choice">
        <h4>Why This Engineering Choice</h4>
        <p>${ch.engineeringChoice}</p>
      </div>
      <div class="bf-callout bf-callout--failure">
        <h4>What Breaks If You Get It Wrong</h4>
        <p>${ch.failureMode}</p>
      </div>
      <div class="bf-eq-card">
        <div class="bf-eq-math">${renderLatex(ch.equationLatex)}</div>
        <p class="bf-eq-caption">${ch.equationCaption}</p>
      </div>
      ${renderChapterExperimentShell(ch)}
      <div id="bf-ch-chart-wrap">${ch.chartId ? renderChapterChart(ch.chartId, op) : ''}</div>
      <section class="bf-defense" aria-label="Chapter defense check">
        <p class="bf-defense-kicker">Socratic Defense Check</p>
        ${predictHtml}
        <p class="bf-defense-q">${ch.defense.prompt}</p>
        <div class="bf-defense-opts">${optsHtml}</div>
        ${feedbackHtml}
      </section>
      <div class="bf-nav-row">
        <button type="button" class="bf-btn" id="bf-prev-ch" ${chapterIdx === 0 ? 'disabled' : ''}>← Previous</button>
        <button type="button" class="bf-btn bf-btn--primary" id="bf-next-ch" ${chapterIdx === CHAPTERS.length - 1 ? 'disabled' : ''}>Next Step →</button>
      </div>
    `;
  }

  bind3DFocusLinks(railBody);
  if (exploreMode === 'chapter') bindChapterExperiment(ch);

  for (const btn of railBody.querySelectorAll<HTMLButtonElement>('[data-chapter]')) {
    btn.addEventListener('click', () => goToChapter(Number(btn.dataset.chapter)));
  }
  railBody.querySelector<HTMLSelectElement>('#bf-part-select')?.addEventListener('change', ev => {
    const val = (ev.target as HTMLSelectElement).value;
    if (!val) return;
    selectedId = val;
    exploreMode = 'part';
    syncStage();
    stage.focusComponent(val);
    renderExplore();
  });
  railBody.querySelector('#bf-back-tour')?.addEventListener('click', () => goToChapter(chapterIdx));
  railBody.querySelector('#bf-inspect-focus')?.addEventListener('click', () => {
    if (selectedId) stage.focusComponent(selectedId);
  });
  railBody.querySelector('#bf-inspect-iso')?.addEventListener('click', () => {
    isolateSelected = !isolateSelected;
    syncStage();
    renderExplore();
  });
  for (const btn of railBody.querySelectorAll<HTMLButtonElement>('[data-defense-opt]')) {
    btn.addEventListener('click', () => {
      const idx = Number(btn.dataset.defenseOpt);
      answeredOption.set(ch.id, idx);
      if (idx === ch.defense.correctIndex) {
        masteredChapters.add(ch.id);
        saveMasteredChapters(masteredChapters);
      }
      renderExplore();
    });
  }
  railBody.querySelector('#bf-prev-ch')?.addEventListener('click', () => goToChapter(chapterIdx - 1));
  railBody.querySelector('#bf-next-ch')?.addEventListener('click', () => goToChapter(chapterIdx + 1));
}

// ==================== LIVE LAB TAB ====================
function updateLabReadouts(simRes?: AcceleratorSimulationResult) {
  const res = simRes ?? evaluateAccelerator(op);

  const setHtml = (id: string, html: string) => {
    const el = railBody.querySelector<HTMLElement>(id);
    if (el) el.innerHTML = html;
  };
  const setText = (id: string, text: string) => {
    const el = railBody.querySelector<HTMLElement>(id);
    if (el) el.textContent = text;
  };

  setHtml('#bf-lab-yield-val', `${fmtSciHtml(res.neutronYieldNS)} n/s`);
  setHtml('#bf-lab-yield-sub', `P(D→n) = ${fmtSciHtml(res.fusionProbabilityPerD)} · range ${res.stoppingRangeUm.toFixed(1)} µm`);

  setHtml('#bf-lab-temp-val', `${res.targetSurfaceTempC.toFixed(0)} °C ${renderRegimePill(res.desorptionRegime)}`);
  setText(
    '#bf-lab-temp-sub',
    `Bulk ${res.targetBulkTempC.toFixed(0)} °C + ΔT_flash ${res.targetFlashTempC.toFixed(0)} °C · ${res.effectiveHeatFluxMWm2.toFixed(1)} MW/m²`,
  );

  setText('#bf-lab-life-val', formatHalfLife(res.targetHalfLifeHours));
  setText(
    '#bf-lab-life-sub',
    `Spot ${res.peakHeatFluxMWm2.toFixed(1)} MW/m² · ${(res.beamPowerW / 1000).toFixed(2)} kW beam`,
  );

  const transPct = res.columnTransmission * 100;
  const optVal = railBody.querySelector<HTMLElement>('#bf-lab-optics-val');
  if (optVal) {
    optVal.textContent = `${transPct.toFixed(1)}% · ${res.beamSpotAreaCM2.toFixed(2)} cm²`;
    optVal.className = `bf-kpi-val ${transPct >= 95 ? 'bf-tone-green' : transPct >= 65 ? 'bf-tone-amber' : 'bf-tone-red'}`;
  }
  setText(
    '#bf-lab-optics-sub',
    `Spot r = ${res.beamSpotRadiusMm.toFixed(1)} mm · I_eff = ${res.effectiveBeamCurrentMA.toFixed(1)} mA · B(90°) = ${(res.bendingFieldT * 1000).toFixed(1)} mT`,
  );

  setHtml('#bf-lab-aad-val', `${fmtSciHtml(res.aadAlphaRateHz)} Hz`);
  setText(
    '#bf-lab-aad-sub',
    `E_α ${res.aadAlphaEnergyMeV.toFixed(2)} MeV · E_n,assoc ${res.aadNeutronEnergyMeV.toFixed(2)} MeV · A_aniso ${res.aadAnisotropyFactor.toFixed(2)}`,
  );

  setHtml('#bf-lab-q-val', `Q_beam ${fmtSciHtml(res.beamQ)}`);
  setHtml(
    '#bf-lab-q-sub',
    `Q_wall ${fmtSciHtml(res.wallPlugQ)} · NEC ${res.necStageVoltageKV.toFixed(1)} kV/stage (${res.necAvgFieldKVcm.toFixed(2)} kV/cm)`,
  );

  const targetSel = railBody.querySelector<HTMLSelectElement>('#bf-lab-target');
  if (targetSel && targetSel.value !== op.targetMode) targetSel.value = op.targetMode;

  const massSepBtn = railBody.querySelector<HTMLButtonElement>('#bf-lab-mass-sep');
  if (massSepBtn) {
    massSepBtn.classList.toggle('bf-btn--primary', op.massSeparationEnabled);
    massSepBtn.classList.toggle('bf-btn--danger', !op.massSeparationEnabled);
    massSepBtn.textContent = `90° Mass Sep: ${op.massSeparationEnabled ? 'ON (Pure D⁺)' : 'OFF (+D₂⁺ Heat)'}`;
  }

  setText('#bf-out-accel', `${op.accelKV} kV`);
  setText('#bf-out-current', `${op.beamCurrentMA.toFixed(1)} mA`);
  setText('#bf-out-ext', `${op.extractionKV} kV`);
  setText('#bf-lab-ecris-est', `LEBT Solenoid Current (ECRIS est. ${res.empiricalEcrisCurrentMA.toFixed(1)} mA)`);
  setText('#bf-out-sol', `${op.solenoidA} A`);
  setText('#bf-out-tratio', op.tritiumRatio.toFixed(2));

  const penaltyEl = railBody.querySelector<HTMLElement>('#bf-lab-penalty');
  if (penaltyEl) {
    if (res.unseparatedHeatPenaltyW > 0) {
      penaltyEl.hidden = false;
      penaltyEl.innerHTML = `<h4>Unseparated Molecular Beam Penalty</h4><p>Bypassing the 90° magnet dumps an extra <strong>${res.unseparatedHeatPenaltyW.toFixed(0)} W</strong> of low-yield D₂⁺/D₃⁺ heat straight into the target surface.</p>`;
    } else {
      penaltyEl.hidden = true;
      penaltyEl.innerHTML = '';
    }
  }

  const speciesBody = railBody.querySelector<HTMLElement>('#bf-lab-species-body');
  if (speciesBody) {
    speciesBody.innerHTML = res.species.map(sp => `
      <tr>
        <td>${sp.species}</td>
        <td>${(sp.larmorRadiusM * 100).toFixed(1)} cm</td>
        <td>${sp.exitDeflectionDeg.toFixed(0)}°</td>
        <td>${sp.transmitted ? '90° Pass' : op.massSeparationEnabled ? 'Dumped' : 'Leaks!'}</td>
      </tr>
    `).join('');
  }

  setHtml(
    '#bf-lab-charts',
    `${renderCrossSectionStoppingChart(op)}${renderChapterChart('rotating-current', op)}${renderChapterChart('rotating-energy', op)}`,
  );
}

function renderLab() {
  if (railBody.dataset.view !== 'lab') {
    railBody.dataset.view = 'lab';
    railBody.innerHTML = `
      <div class="bf-kpi-grid">
        <div class="bf-kpi">
          <div class="bf-kpi-label">Neutron Yield</div>
          <div class="bf-kpi-val" id="bf-lab-yield-val"></div>
          <div class="bf-kpi-sub" id="bf-lab-yield-sub"></div>
        </div>
        <div class="bf-kpi">
          <div class="bf-kpi-label">Target Surface Temp</div>
          <div class="bf-kpi-val" id="bf-lab-temp-val"></div>
          <div class="bf-kpi-sub" id="bf-lab-temp-sub"></div>
        </div>
        <div class="bf-kpi">
          <div class="bf-kpi-label">Tritium Half-Life</div>
          <div class="bf-kpi-val" id="bf-lab-life-val"></div>
          <div class="bf-kpi-sub" id="bf-lab-life-sub"></div>
        </div>
        <div class="bf-kpi">
          <div class="bf-kpi-label">Optics Trans. &amp; Spot</div>
          <div class="bf-kpi-val" id="bf-lab-optics-val"></div>
          <div class="bf-kpi-sub" id="bf-lab-optics-sub"></div>
        </div>
        <div class="bf-kpi">
          <div class="bf-kpi-label">AAD 150° Kinematics</div>
          <div class="bf-kpi-val" id="bf-lab-aad-val"></div>
          <div class="bf-kpi-sub" id="bf-lab-aad-sub"></div>
        </div>
        <div class="bf-kpi">
          <div class="bf-kpi-label">Fusion Gain (Q_beam / Q_wall)</div>
          <div class="bf-kpi-val" id="bf-lab-q-val"></div>
          <div class="bf-kpi-sub" id="bf-lab-q-sub"></div>
        </div>
      </div>

      <div class="bf-lab-toggle-row">
        <select id="bf-lab-target" aria-label="Target configuration">
          <option value="rotating-tit" ${op.targetMode === 'rotating-tit' ? 'selected' : ''}>Rotating 270 Ci TiT Target (IPR)</option>
          <option value="stationary-tit" ${op.targetMode === 'stationary-tit' ? 'selected' : ''}>Stationary 48.6 Ci TiT Target (IPR)</option>
          <option value="lit-comparison" ${op.targetMode === 'lit-comparison' ? 'selected' : ''}>Solid LiT Target Comparison (Marathon)</option>
        </select>
        <button type="button" class="bf-btn ${op.massSeparationEnabled ? 'bf-btn--primary' : 'bf-btn--danger'}" id="bf-lab-mass-sep"></button>
      </div>

      <div class="bf-slider-group">
        <label class="bf-slider-row">
          <span class="bf-slider-top"><span>HV Deck Acceleration Voltage</span><output id="bf-out-accel"></output></span>
          <input type="range" id="bf-sl-accel" min="80" max="300" step="5" value="${op.accelKV}" />
        </label>
        <label class="bf-slider-row">
          <span class="bf-slider-top"><span>Analyzed D⁺ Beam Current</span><output id="bf-out-current"></output></span>
          <input type="range" id="bf-sl-current" min="0.5" max="15" step="0.5" value="${op.beamCurrentMA}" />
        </label>
        <label class="bf-slider-row">
          <span class="bf-slider-top"><span>ECRIS Extraction Voltage</span><output id="bf-out-ext"></output></span>
          <input type="range" id="bf-sl-ext" min="10" max="40" step="1" value="${op.extractionKV}" />
        </label>
        <label class="bf-slider-row">
          <span class="bf-slider-top"><span id="bf-lab-ecris-est"></span><output id="bf-out-sol"></output></span>
          <input type="range" id="bf-sl-sol" min="80" max="220" step="2" value="${op.solenoidA}" />
        </label>
        <label class="bf-slider-row">
          <span class="bf-slider-top"><span>Target Loading Ratio (T/Ti or T/Li)</span><output id="bf-out-tratio"></output></span>
          <input type="range" id="bf-sl-tratio" min="0.5" max="1.9" step="0.05" value="${op.tritiumRatio}" />
        </label>
      </div>

      <div class="bf-callout bf-callout--failure" id="bf-lab-penalty" hidden></div>

      <table class="bf-species-table">
        <thead><tr><th>Species</th><th>Larmor R</th><th>Bend</th><th>Fate</th></tr></thead>
        <tbody id="bf-lab-species-body"></tbody>
      </table>

      <div id="bf-lab-charts"></div>
    `;

    const bindRange = (id: string, key: keyof AcceleratorOperatingPoint) => {
      railBody.querySelector<HTMLInputElement>(id)?.addEventListener('input', ev => {
        op = {...op, [key]: Number((ev.target as HTMLInputElement).value)};
        const res = syncStage();
        updateLabReadouts(res);
      });
    };
    bindRange('#bf-sl-accel', 'accelKV');
    bindRange('#bf-sl-current', 'beamCurrentMA');
    bindRange('#bf-sl-ext', 'extractionKV');
    bindRange('#bf-sl-sol', 'solenoidA');
    bindRange('#bf-sl-tratio', 'tritiumRatio');

    railBody.querySelector<HTMLSelectElement>('#bf-lab-target')?.addEventListener('change', ev => {
      op = {...op, targetMode: (ev.target as HTMLSelectElement).value as AcceleratorOperatingPoint['targetMode']};
      const res = syncStage();
      updateLabReadouts(res);
    });
    railBody.querySelector('#bf-lab-mass-sep')?.addEventListener('click', () => {
      op = {...op, massSeparationEnabled: !op.massSeparationEnabled};
      lens = 'beam';
      const res = syncStage();
      updateLabReadouts(res);
    });
  } else {
    // Sync slider values if op was modified from Explore chapters
    const syncSlider = (id: string, val: number) => {
      const input = railBody.querySelector<HTMLInputElement>(id);
      if (input && Number(input.value) !== val) input.value = String(val);
    };
    syncSlider('#bf-sl-accel', op.accelKV);
    syncSlider('#bf-sl-current', op.beamCurrentMA);
    syncSlider('#bf-sl-ext', op.extractionKV);
    syncSlider('#bf-sl-sol', op.solenoidA);
    syncSlider('#bf-sl-tratio', op.tritiumRatio);
  }

  updateLabReadouts();
}

// ==================== MODERN / SOTA TAB ====================
function updateSotaCardInPlace(sotaId: SotaId, iprRes?: AcceleratorSimulationResult) {
  const baseRes = iprRes ?? evaluateAccelerator(op);
  const evalRes = evaluateSota(sotaId, sotaParams[sotaId], baseRes, op);

  // Push FX params straight to the 3D stage (cached if model isn't loaded yet)
  stage.setSotaFxParams(sotaId, evalRes.fx);

  const card = railBody.querySelector<HTMLElement>(`[data-sota-card="${sotaId}"]`);
  if (!card) return;

  const ratioEl = card.querySelector<HTMLElement>('[data-sota-ratio]');
  if (ratioEl) {
    ratioEl.textContent = `${evalRes.yieldVsIprRatio.toFixed(2)}× IPR yield`;
  }
  const headMetricEl = card.querySelector<HTMLElement>('[data-sota-head-metric]');
  if (headMetricEl) headMetricEl.textContent = evalRes.headlineMetric;
  const headValEl = card.querySelector<HTMLElement>('[data-sota-head-val]');
  if (headValEl) headValEl.textContent = evalRes.headlineValue;

  const kpisEl = card.querySelector<HTMLElement>('[data-sota-kpis]');
  if (kpisEl) {
    kpisEl.innerHTML = evalRes.kpis.map(kpi => `
      <div class="bf-sota-kpi bf-sota-kpi--${kpi.tone ?? 'cyan'}">
        <span class="bf-sota-kpi-label">${kpi.label}</span>
        <strong class="bf-sota-kpi-val">${kpi.value}</strong>
      </div>
    `).join('');
  }

  const noteEl = card.querySelector<HTMLElement>('[data-sota-note]');
  if (noteEl) noteEl.textContent = evalRes.comparisonNote;

  for (const spec of SOTA_SLIDERS[sotaId]) {
    const out = card.querySelector<HTMLElement>(`[data-sota-out="${spec.key}"]`);
    if (out) out.textContent = formatSotaSliderValue(sotaParams[sotaId][spec.key] ?? spec.defaultValue, spec);
  }
}

function renderSota() {
  railBody.dataset.view = 'sota';
  const iprRes = evaluateAccelerator(op);

  const cards = SOTA_ALTERNATIVES.map(alt => {
    const isViewing = activeModel === alt.id;
    const activeComp = isViewing
      ? (alt.components.find(c => c.id === selectedSotaPartId) ?? alt.components[0])
      : null;

    const partsInspectorHtml = isViewing && activeComp
      ? `
        <div class="bf-sota-inspector">
          <div class="bf-sota-part-pills" role="group" aria-label="${alt.shortName} 3D sub-assemblies">
            ${alt.components.map(c => `
              <button type="button" class="bf-sota-part-pill ${c.id === activeComp.id ? 'is-active' : ''}" data-sota-part="${c.id}">
                <span>${c.num}</span> ${c.name}
              </button>
            `).join('')}
          </div>
          <div class="bf-sota-part-detail">
            <div class="bf-sota-part-head">
              <strong>${activeComp.num}. ${activeComp.name}</strong>
              <span class="bf-sota-spec-chip">${activeComp.specBadge}</span>
            </div>
            <p>${activeComp.summary}</p>
            <p class="bf-sota-part-role"><strong>Role:</strong> ${activeComp.engineeringRole}</p>
          </div>
        </div>
      `
      : '';

    const slidersHtml = SOTA_SLIDERS[alt.id].map(spec => {
      const val = sotaParams[alt.id][spec.key] ?? spec.defaultValue;
      return `
        <label class="bf-slider-row">
          <span class="bf-slider-top">
            <span>${spec.label}</span>
            <output data-sota-out="${spec.key}">${formatSotaSliderValue(val, spec)}</output>
          </span>
          <input
            type="range"
            data-sota-slider="${alt.id}"
            data-sota-key="${spec.key}"
            min="${spec.min}"
            max="${spec.max}"
            step="${spec.step}"
            value="${val}"
          />
        </label>
      `;
    }).join('');

    return `
      <article class="bf-sota-card ${isViewing ? 'is-active' : ''}" data-sota-card="${alt.id}">
        <button type="button" class="bf-sota-render-btn" data-sota-model="${alt.id}" title="Load ${alt.shortName} in interactive 3D viewport">
          <img src="${alt.renderWebp}" alt="${alt.name} 3D studio render" width="1600" height="900" loading="lazy" decoding="async" />
          <span class="bf-sota-render-pill">${isViewing ? '● Active in 3D Stage' : 'Inspect Live 3D CAD ↗'}</span>
        </button>
        <div class="bf-sota-top">
          <h3 class="bf-sota-name">${alt.name}</h3>
          <span class="bf-sota-badge">${alt.yieldRangeNS}</span>
        </div>
        <p class="bf-sota-meta">${alt.archetype} · ${alt.trl}</p>
        <div class="bf-sota-actions">
          <button type="button" class="bf-btn ${isViewing ? 'bf-btn--primary' : ''}" data-sota-model="${alt.id}">
            ${isViewing ? 'Viewing Live 3D' : 'Open 3D Model'}
          </button>
          <button type="button" class="bf-mini-btn" data-focus-3d="${alt.replacesId}">
            Compare vs. IPR ${alt.replacesSubsystem.split(' ')[0]}
          </button>
        </div>
        ${partsInspectorHtml}
        <section class="bf-sota-solver ${isViewing ? 'is-live' : ''}" aria-label="${alt.shortName} quantitative mini-solver">
          <div class="bf-sota-solver-head">
            <div>
              <div class="bf-sota-solver-kicker" data-sota-head-metric></div>
              <div class="bf-sota-solver-headline" data-sota-head-val></div>
            </div>
            <span class="bf-sota-ratio-badge" data-sota-ratio></span>
          </div>
          <div class="bf-slider-group bf-slider-group--compact">${slidersHtml}</div>
          <div class="bf-sota-kpi-grid" data-sota-kpis></div>
          <p class="bf-sota-compare-note" data-sota-note></p>
        </section>
        <p class="bf-sota-row"><strong>Replaces in IPR 2025:</strong> ${alt.replacesSubsystem}</p>
        <p class="bf-sota-row"><strong>Bottleneck Eliminated:</strong> ${alt.bottleneckSolved}</p>
        <p class="bf-sota-row"><strong>New Trade-Off:</strong> ${alt.newTradeoff}</p>
        <p class="bf-sota-row"><strong>Physics:</strong> ${alt.physicsSummary}</p>
        <p class="bf-sota-row bf-sota-ref"><strong>Reference Systems:</strong> ${alt.exampleFacilities}</p>
      </article>
    `;
  }).join('');

  railBody.innerHTML = `
    <div class="bf-callout bf-callout--sota">
      <h4>6 Modern &amp; Frontier Architectures — Live Mini-Solvers &amp; 3D CAD</h4>
      <p>Adjust any architecture's governing sliders to compute live physics ratios against IPR 2025—and open its 3D CAD model to drive bespoke live animations in real time.</p>
    </div>
    ${activeModel !== 'ipr' ? `<div class="bf-sota-return-wrap"><button type="button" class="bf-btn" id="bf-sota-return-ipr">← Return 3D Stage to IPR 2025 Baseline</button></div>` : ''}
    ${renderFrontierChart()}
    ${cards}
    ${renderControlArchitectureSvg()}
  `;

  bind3DFocusLinks(railBody);
  railBody.querySelector('#bf-sota-return-ipr')?.addEventListener('click', () => setActiveModel('ipr'));
  for (const el of railBody.querySelectorAll<HTMLElement>('[data-sota-model]')) {
    el.addEventListener('click', () => {
      const id = el.dataset.sotaModel as SotaId;
      setActiveModel(id);
    });
  }
  for (const el of railBody.querySelectorAll<HTMLElement>('[data-sota-part]')) {
    el.addEventListener('click', () => {
      const partId = el.dataset.sotaPart!;
      selectedSotaPartId = partId;
      syncStage();
      stage.focusComponent(partId);
      renderSota();
    });
  }

  for (const input of railBody.querySelectorAll<HTMLInputElement>('[data-sota-slider]')) {
    input.addEventListener('input', () => {
      const sotaId = input.dataset.sotaSlider as SotaId;
      const key = input.dataset.sotaKey!;
      sotaParams[sotaId] = {...sotaParams[sotaId], [key]: Number(input.value)};
      updateSotaCardInPlace(sotaId);
    });
  }

  // Populate initial quantitative KPIs & push initial FX params for all 6 SOTA models
  for (const alt of SOTA_ALTERNATIVES) {
    updateSotaCardInPlace(alt.id, iprRes);
  }
}

// ==================== SCOPE & TRUST TAB ====================
function renderScope() {
  railBody.dataset.view = 'scope';
  railBody.innerHTML = `
    <div class="bf-scope-block">
      <h3>What This Solves</h3>
      <p>Thick-target D(T,n)⁴He fusion yield via Composite Simpson quadrature with Geant4 v11.4.0 ICRU49 stopping, finite TiT film thickness, and surface depletion layer against the Bosch–Hale cross section in TiT (T/Ti ≥ 1.5) and LiT; exact 90° dipole Larmor separation for D⁺, D₂⁺, and D₃⁺; 1D Kapchinskij–Vladimirskij (KV) space-charge envelope &amp; NEC bore transmission; coupled steady-state + rotating flash TiT thermal conduction &amp; Arrhenius tritium desorption half-life; 150° Associated Alpha Diagnostic kinematics; and 6 quantitative SOTA mini-solvers.</p>
    </div>
    <div class="bf-scope-block">
      <h3>Numerical Verification</h3>
      <p>Composite Simpson quadrature converges to sub-0.1% step-size stability across 10–350 keV in TiT and LiT, reproducing Marathon's ICRU49 stopping to &lt; 10⁻⁶ and NIST PSTAR Titanium electronic peak, conserving total solid-angle Jacobian (&lt; 10⁻⁴), and verifying all 6 SOTA scaling laws. The 3D CAD assemblies are parametrically generated in build123d (STEP &amp; Khronos-validated glTF 2.0) using published HV deck (3584 × 3784 × 3857 mm), 1205 mm clearance, 2818 mm beam axis, and 200 cm / 150° AAD dimensions.</p>
    </div>
    <div class="bf-scope-block">
      <h3>Experimental Comparison</h3>
      <p>Thick-target rotating and stationary TiT predictions overlay directly against published IPR commissioning measurements in Vala et al. (2025): Fig. 20 (1.44 × 10¹² n/s at 250 keV, 8 mA), Fig. 19 (125–225 keV scans), and Figs. 15–16 (stationary 48.6 Ci TiT). Empirical ECRIS beam-current estimates interpolate Figs. 5–7, and Twiss phase-space ellipses plot Figs. 12–13 directly.</p>
    </div>
    <div class="bf-scope-block">
      <h3>What Is Omitted</h3>
      <p>Self-consistent 3D space-charge PIC optics through the extraction meniscus and asymmetric quadrupole triplets, transient 3D conjugate CFD water cooling inside the rotating copper backing, and hall-wide Monte Carlo neutron skyshine and structural activation transport.</p>
    </div>
    <div class="bf-scope-block">
      <h3>What Measurements Would Calibrate It Further</h3>
      <p>Direct TiT surface thermography during rotation, time-resolved THRS tritium exhaust monitoring, multi-angle foil-activation neutron spectra, and 3D Hall-probe field maps of the 90° dipole and quadrupole triplets.</p>
    </div>
  `;
}

function renderRail() {
  if (activeTab === 'explore') renderExplore();
  else if (activeTab === 'lab') renderLab();
  else if (activeTab === 'sota') renderSota();
  else renderScope();
}

// ==================== PERSISTENT HUD & WAI-ARIA TAB CONTROLS ====================
for (const btn of root.querySelectorAll<HTMLButtonElement>('[data-lens]')) {
  btn.addEventListener('click', () => {
    lens = btn.dataset.lens as StageLens;
    const res = syncStage();
    if (activeTab === 'explore' && exploreMode === 'chapter') {
      updateChapterExperimentInPlace(CHAPTERS[chapterIdx], res);
    }
  });
}
backIprBtn.addEventListener('click', () => setActiveModel('ipr'));
sotaPrevBtn.addEventListener('click', () => {
  if (activeModel === 'ipr') return;
  const idx = SOTA_ALTERNATIVES.findIndex(s => s.id === activeModel);
  const prev = SOTA_ALTERNATIVES[(idx - 1 + SOTA_ALTERNATIVES.length) % SOTA_ALTERNATIVES.length];
  setActiveModel(prev.id);
});
sotaNextBtn.addEventListener('click', () => {
  if (activeModel === 'ipr') return;
  const idx = SOTA_ALTERNATIVES.findIndex(s => s.id === activeModel);
  const next = SOTA_ALTERNATIVES[(idx + 1) % SOTA_ALTERNATIVES.length];
  setActiveModel(next.id);
});

function activateTab(nextTab: RailTab, focusBtn = false) {
  activeTab = nextTab;
  if ((activeTab === 'explore' || activeTab === 'lab') && activeModel !== 'ipr') {
    activeModel = 'ipr';
    stage.setModel('ipr');
    syncStage();
  }
  syncTabs();
  renderRail();
  if (focusBtn) {
    root.querySelector<HTMLButtonElement>(`#bf-tab-${nextTab}`)?.focus();
  }
}

const tabButtons = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-tab]'));
for (const btn of tabButtons) {
  btn.addEventListener('click', () => {
    activateTab(btn.dataset.tab as RailTab, false);
  });
  btn.addEventListener('keydown', ev => {
    const idx = RAIL_TABS.indexOf(btn.dataset.tab as RailTab);
    if (idx < 0) return;
    if (ev.key === 'ArrowRight') {
      ev.preventDefault();
      ev.stopPropagation();
      activateTab(RAIL_TABS[(idx + 1) % RAIL_TABS.length], true);
    } else if (ev.key === 'ArrowLeft') {
      ev.preventDefault();
      ev.stopPropagation();
      activateTab(RAIL_TABS[(idx - 1 + RAIL_TABS.length) % RAIL_TABS.length], true);
    } else if (ev.key === 'Home') {
      ev.preventDefault();
      ev.stopPropagation();
      activateTab(RAIL_TABS[0], true);
    } else if (ev.key === 'End') {
      ev.preventDefault();
      ev.stopPropagation();
      activateTab(RAIL_TABS[RAIL_TABS.length - 1], true);
    }
  });
}

function setViewPopoverOpen(open: boolean) {
  viewPopover.hidden = !open;
  viewBtn.classList.toggle('is-active', open);
  viewBtn.setAttribute('aria-expanded', String(open));
}
viewBtn.addEventListener('click', ev => {
  ev.stopPropagation();
  setViewPopoverOpen(Boolean(viewPopover.hidden));
});
document.addEventListener('pointerdown', ev => {
  if (viewPopover.hidden) return;
  const t = ev.target as Node | null;
  if (t && (viewPopover.contains(t) || viewBtn.contains(t))) return;
  setViewPopoverOpen(false);
});
pinsBtn.addEventListener('click', () => {
  showCallouts = !showCallouts;
  syncStage();
});
isolateBtn.addEventListener('click', () => {
  isolateSelected = !isolateSelected;
  syncStage();
  if (activeTab === 'explore' && exploreMode === 'part') renderExplore();
});
pauseBtn.addEventListener('click', () => {
  paused = !paused;
  syncStage();
});
resetBtn.addEventListener('click', () => {
  isolateSelected = false;
  explodeAmount = 0;
  explodeInput.value = '0';
  clipAxis = 'none';
  clipAxisSelect.value = 'none';
  clipValInput.disabled = true;
  syncStage();
  stage.resetCamera();
});
explodeInput.addEventListener('input', () => {
  explodeAmount = Number(explodeInput.value);
  syncStage();
});
clipAxisSelect.addEventListener('change', () => {
  clipAxis = clipAxisSelect.value as ClipAxis;
  clipValInput.disabled = clipAxis === 'none';
  syncStage();
});
clipValInput.addEventListener('input', () => {
  clipValue = Number(clipValInput.value);
  syncStage();
});

// Hold SPACE + drag to physically pan/move through 3D space!
window.addEventListener('keydown', ev => {
  const target = ev.target as HTMLElement | null;
  const tag = target?.tagName;
  if (ev.key === 'Escape' && !viewPopover.hidden) {
    setViewPopoverOpen(false);
    viewBtn.focus();
    return;
  }
  if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
  if (ev.code === 'Space') {
    if (
      tag === 'BUTTON' ||
      tag === 'A' ||
      target?.getAttribute('role') === 'tab' ||
      target?.closest('button, a, [role="tab"]')
    ) {
      return;
    }
    ev.preventDefault();
    stage.setPanMode(true);
    panBadge.hidden = false;
    return;
  }
  if (target?.getAttribute('role') === 'tab' || target?.closest('[role="tablist"]')) return;
  if (ev.key === '1') { lens = 'hardware'; syncStage(); }
  else if (ev.key === '2') { lens = 'potential'; syncStage(); }
  else if (ev.key === '3') { lens = 'beam'; syncStage(); }
  else if (ev.key === '4') { lens = 'vacuum'; syncStage(); }
  else if (ev.key === 'p' || ev.key === 'P') { showCallouts = !showCallouts; syncStage(); }
  else if (ev.key === 'i' || ev.key === 'I') { isolateSelected = !isolateSelected; syncStage(); if (activeTab === 'explore' && exploreMode === 'part') renderExplore(); }
  else if (ev.key === 'k' || ev.key === 'K') { paused = !paused; syncStage(); }
  else if (ev.key === 'r' || ev.key === 'R') { resetBtn.click(); }
  else if (ev.key === 'ArrowRight' && activeTab === 'explore' && chapterIdx < CHAPTERS.length - 1) { goToChapter(chapterIdx + 1); }
  else if (ev.key === 'ArrowLeft' && activeTab === 'explore' && chapterIdx > 0) { goToChapter(chapterIdx - 1); }
});

window.addEventListener('keyup', ev => {
  if (ev.code === 'Space') {
    stage.setPanMode(false);
    panBadge.hidden = true;
  }
});
window.addEventListener('blur', () => {
  stage.setPanMode(false);
  panBadge.hidden = true;
});

syncStage();
syncTabs();
renderRail();
