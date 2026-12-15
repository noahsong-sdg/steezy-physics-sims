/**
 * Beam-Driven Fusion Study Entry Point (/beam-fusion.html)
 * Decluttered, resizable workbench:
 *  - Calm 3D stage (4 lenses top-left, compact View popover + Reset top-right, Space+drag to move through space)
 *  - Draggable sidebar resizer (shared mountInspectorResizer)
 *  - 4 consolidated tabs: Explore (10-step Guided Tour + All 18 Parts unified) · Lab · SOTA · Scope
 */
import '../../platform/shell/tokens.css';
import '../../platform/shell/shell.css';
import './beam-fusion.css';

import katex from 'katex';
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
import {CHAPTERS, SUBSYSTEMS, SUBSYSTEM_BY_ID} from './chapters.js';
import {
  renderChapterChart,
  renderControlArchitectureSvg,
  renderFrontierChart,
} from './charts.js';
import {IPR_SPECS} from './ipr-data.js';
import {
  DEFAULT_OPERATING_POINT,
  evaluateAccelerator,
  type AcceleratorOperatingPoint,
} from './ipr-physics.js';
import {
  COMMISSIONING_STAGES,
  SOTA_ALTERNATIVES,
  SOTA_BY_ID,
  type SotaId,
} from './sota-alternatives.js';

type RailTab = 'explore' | 'lab' | 'sota' | 'scope';
type ExploreMode = 'chapter' | 'part';

const shellHost = document.getElementById('atom-shell')!;
mountAtomShell(shellHost, {active: 'source', siblings: []});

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
const masteredChapters = new Set<string>();
const answeredOption = new Map<string, number>();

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
      <span>IPR 14-MeV D–T Accelerator · 300 kV</span>
      <a href="${IPR_SPECS.doi}" target="_blank" rel="noopener">Vala et al. (2025) ↗</a>
    </div>
    <nav class="bf-tabs" role="tablist" aria-label="Workbench modes">
      <button type="button" role="tab" class="bf-tab-btn is-active" data-tab="explore" aria-selected="true">Explore</button>
      <button type="button" role="tab" class="bf-tab-btn" data-tab="lab" aria-selected="false">Live Lab</button>
      <button type="button" role="tab" class="bf-tab-btn" data-tab="sota" aria-selected="false">SOTA</button>
      <button type="button" role="tab" class="bf-tab-btn" data-tab="scope" aria-selected="false">Scope</button>
    </nav>
    <div id="bf-rail-body" class="bf-rail-body"></div>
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
    <span><i class="bf-swatch" style="background:#38bdf8"></i>2818 mm laser plane</span>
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
    <span><i class="bf-swatch" style="background:#38bdf8"></i>D⁺ (90° bend)</span>
    <span><i class="bf-swatch" style="background:#f59e0b"></i>D₂⁺/D₃⁺ dump</span>
    <span><i class="bf-swatch" style="background:#fbbf24"></i>Spinning TiT + 150° α</span>
  `,
  vacuum: `
    <span><i class="bf-swatch" style="background:#14b8a6"></i>4× 700 L/s TMP (10⁻⁷ mbar)</span>
    <span><i class="bf-swatch" style="background:#f59e0b"></i>CompactRIO + Fiber</span>
  `,
};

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

function syncStage() {
  const isIpr = activeModel === 'ipr';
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
    showCallouts,
    paused,
  };
  stage.setState(patch);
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
}

function syncTabs() {
  for (const btn of root.querySelectorAll<HTMLButtonElement>('[data-tab]')) {
    const active = btn.dataset.tab === activeTab;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-selected', String(active));
  }
}

function renderLatex(tex: string): string {
  try {
    return katex.renderToString(tex, {displayMode: true, throwOnError: false});
  } catch {
    return `<code>${tex}</code>`;
  }
}

function fmtSciHtml(v: number): string {
  if (!Number.isFinite(v) || v === 0) return '0';
  const exp = Math.floor(Math.log10(Math.abs(v)));
  if (exp >= -1 && exp <= 3) return v.toFixed(exp < 1 ? 2 : 1);
  const mant = v / Math.pow(10, exp);
  return `${mant.toFixed(2)} × 10<sup>${exp}</sup>`;
}

function bind3DFocusLinks(container: HTMLElement) {
  for (const el of container.querySelectorAll<HTMLElement>('[data-focus-3d]')) {
    el.addEventListener('click', () => {
      const targetId = el.dataset.focus3d!;
      if (activeModel !== 'ipr') {
        activeModel = 'ipr';
        stage.setModel('ipr');
      }
      selectedId = targetId;
      syncStage();
      stage.focusComponent(targetId);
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

function renderExplore() {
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
        <div class="bf-step-pills" aria-label="10-step guided walkthrough">${dots}</div>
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
        <div style="color:#7dd3fc;margin-top:3px"><strong>Result:</strong> ${st.measuredResult}</div>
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
    const extraSvg = ch.id === 'mebt-vacuum' ? renderControlArchitectureSvg() : '';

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
      ${extraSvg}
      ${ch.chartId ? renderChapterChart(ch.chartId, op) : ''}
      <section class="bf-defense" aria-label="Chapter defense check">
        <p class="bf-defense-kicker">Socratic Defense Check</p>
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
      if (idx === ch.defense.correctIndex) masteredChapters.add(ch.id);
      renderExplore();
    });
  }
  railBody.querySelector('#bf-prev-ch')?.addEventListener('click', () => goToChapter(chapterIdx - 1));
  railBody.querySelector('#bf-next-ch')?.addEventListener('click', () => goToChapter(chapterIdx + 1));
}

function renderLab() {
  const res = evaluateAccelerator(op);
  const speciesRows = res.species.map(sp => `
    <tr>
      <td>${sp.species}</td>
      <td>${(sp.larmorRadiusM * 100).toFixed(1)} cm</td>
      <td>${sp.exitDeflectionDeg.toFixed(0)}°</td>
      <td>${sp.transmitted ? '90° Pass' : op.massSeparationEnabled ? 'Dumped' : 'Leaks!'}</td>
    </tr>
  `).join('');

  railBody.innerHTML = `
    <div class="bf-kpi-grid">
      <div class="bf-kpi">
        <div class="bf-kpi-label">Neutron Yield</div>
        <div class="bf-kpi-val">${fmtSciHtml(res.neutronYieldNS)} n/s</div>
        <div class="bf-kpi-sub">P(D→n) = ${fmtSciHtml(res.fusionProbabilityPerD)} · range ${res.stoppingRangeUm.toFixed(1)} µm</div>
      </div>
      <div class="bf-kpi">
        <div class="bf-kpi-label">Target Heat Flux</div>
        <div class="bf-kpi-val">${res.effectiveHeatFluxMWm2.toFixed(1)} MW/m²</div>
        <div class="bf-kpi-sub">Spot ${res.peakHeatFluxMWm2.toFixed(1)} MW/m² · ${(res.beamPowerW / 1000).toFixed(2)} kW</div>
      </div>
      <div class="bf-kpi">
        <div class="bf-kpi-label">NEC Column &amp; Dipole</div>
        <div class="bf-kpi-val">${res.necStageVoltageKV.toFixed(1)} kV/tube</div>
        <div class="bf-kpi-sub">B(90°) = ${(res.bendingFieldT * 1000).toFixed(1)} mT · Ē = ${res.necAvgFieldKVcm.toFixed(2)} kV/cm</div>
      </div>
      <div class="bf-kpi">
        <div class="bf-kpi-label">AAD Alpha Rate (150°)</div>
        <div class="bf-kpi-val">${fmtSciHtml(res.aadAlphaRateHz)} Hz</div>
        <div class="bf-kpi-sub">Eₙ = ${res.aadNeutronEnergyMeV.toFixed(2)} MeV · Q_beam = ${fmtSciHtml(res.wallPlugQ)}</div>
      </div>
    </div>

    <div class="bf-lab-toggle-row">
      <select id="bf-lab-target" aria-label="Target configuration">
        <option value="rotating-tit" ${op.targetMode === 'rotating-tit' ? 'selected' : ''}>Rotating 270 Ci TiT Target (IPR)</option>
        <option value="stationary-tit" ${op.targetMode === 'stationary-tit' ? 'selected' : ''}>Stationary 48.6 Ci TiT Target (IPR)</option>
        <option value="lit-comparison" ${op.targetMode === 'lit-comparison' ? 'selected' : ''}>Solid LiT Target Comparison (Marathon)</option>
      </select>
      <button type="button" class="bf-btn ${op.massSeparationEnabled ? 'bf-btn--primary' : ''}" id="bf-lab-mass-sep">
        90° Mass Sep: ${op.massSeparationEnabled ? 'ON (Pure D⁺)' : 'OFF (+D₂⁺ Heat)'}
      </button>
    </div>

    <div class="bf-slider-group">
      <label class="bf-slider-row">
        <span class="bf-slider-top"><span>HV Deck Acceleration Voltage</span><output>${op.accelKV} kV</output></span>
        <input type="range" id="bf-sl-accel" min="100" max="300" step="5" value="${op.accelKV}" />
      </label>
      <label class="bf-slider-row">
        <span class="bf-slider-top"><span>Analyzed D⁺ Beam Current</span><output>${op.beamCurrentMA.toFixed(1)} mA</output></span>
        <input type="range" id="bf-sl-current" min="0.5" max="15" step="0.5" value="${op.beamCurrentMA}" />
      </label>
      <label class="bf-slider-row">
        <span class="bf-slider-top"><span>ECRIS Extraction Voltage</span><output>${op.extractionKV} kV</output></span>
        <input type="range" id="bf-sl-ext" min="15" max="38" step="1" value="${op.extractionKV}" />
      </label>
      <label class="bf-slider-row">
        <span class="bf-slider-top"><span>LEBT Solenoid Current (ECRIS est. ${res.empiricalEcrisCurrentMA.toFixed(1)} mA)</span><output>${op.solenoidA} A</output></span>
        <input type="range" id="bf-sl-sol" min="180" max="240" step="5" value="${op.solenoidA}" />
      </label>
      <label class="bf-slider-row">
        <span class="bf-slider-top"><span>Target Loading Ratio (T/Ti or T/Li)</span><output>${op.tritiumRatio.toFixed(2)}</output></span>
        <input type="range" id="bf-sl-tratio" min="0.5" max="1.9" step="0.05" value="${op.tritiumRatio}" />
      </label>
    </div>

    ${res.unseparatedHeatPenaltyW > 0 ? `<div class="bf-callout bf-callout--failure"><h4>Unseparated Molecular Beam Penalty</h4><p>Bypassing the 90° magnet dumps an extra <strong>${res.unseparatedHeatPenaltyW.toFixed(0)} W</strong> of low-yield D₂⁺/D₃⁺ heat straight into the target surface.</p></div>` : ''}

    <table class="bf-species-table">
      <thead><tr><th>Species</th><th>Larmor R</th><th>Bend</th><th>Fate</th></tr></thead>
      <tbody>${speciesRows}</tbody>
    </table>

    ${renderChapterChart('rotating-current', op)}
    ${renderChapterChart('stationary-yield', op)}
  `;

  const bindRange = (id: string, key: keyof AcceleratorOperatingPoint) => {
    railBody.querySelector<HTMLInputElement>(id)?.addEventListener('input', ev => {
      op = {...op, [key]: Number((ev.target as HTMLInputElement).value)};
      syncStage();
      renderLab();
    });
  };
  bindRange('#bf-sl-accel', 'accelKV');
  bindRange('#bf-sl-current', 'beamCurrentMA');
  bindRange('#bf-sl-ext', 'extractionKV');
  bindRange('#bf-sl-sol', 'solenoidA');
  bindRange('#bf-sl-tratio', 'tritiumRatio');

  railBody.querySelector<HTMLSelectElement>('#bf-lab-target')?.addEventListener('change', ev => {
    op = {...op, targetMode: (ev.target as HTMLSelectElement).value as AcceleratorOperatingPoint['targetMode']};
    syncStage();
    renderLab();
  });
  railBody.querySelector('#bf-lab-mass-sep')?.addEventListener('click', () => {
    op = {...op, massSeparationEnabled: !op.massSeparationEnabled};
    lens = 'beam';
    syncStage();
    renderLab();
  });
}

function renderSota() {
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

    return `
      <article class="bf-sota-card ${isViewing ? 'is-active' : ''}">
        <button type="button" class="bf-sota-render-btn" data-sota-model="${alt.id}" title="Load ${alt.shortName} in interactive 3D viewport">
          <picture>
            <source srcset="${alt.renderWebp}" type="image/webp" />
            <img src="${alt.renderPng}" alt="${alt.name} 3D studio render" width="1600" height="900" />
          </picture>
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
        <p class="bf-sota-row"><strong>Replaces in IPR 2025:</strong> ${alt.replacesSubsystem}</p>
        <p class="bf-sota-row"><strong>Bottleneck Eliminated:</strong> ${alt.bottleneckSolved}</p>
        <p class="bf-sota-row"><strong>New Trade-Off:</strong> ${alt.newTradeoff}</p>
        <p class="bf-sota-row"><strong>Physics:</strong> ${alt.physicsSummary}</p>
        <p class="bf-sota-row" style="color:#94a3b8;margin-bottom:0"><strong>Reference Systems:</strong> ${alt.exampleFacilities}</p>
      </article>
    `;
  }).join('');

  railBody.innerHTML = `
    <div class="bf-callout bf-callout--sota">
      <h4>6 Modern &amp; Frontier Architectures — Interactive 3D CAD &amp; Renders</h4>
      <p>Click any studio render or <strong>Open 3D Model</strong> below to swap the interactive viewport to that full-detail parametric CAD assembly with bespoke live physics animations and clickable sub-assemblies.</p>
    </div>
    ${activeModel !== 'ipr' ? `<div style="margin-bottom:10px"><button type="button" class="bf-btn" id="bf-sota-return-ipr">← Return 3D Stage to IPR 2025 Baseline</button></div>` : ''}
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
}

function renderScope() {
  railBody.innerHTML = `
    <div class="bf-scope-block">
      <h3>What This Solves</h3>
      <p>Thick-target D(T,n)⁴He fusion yield via RK4 integration of the Bosch–Hale cross section against SRIM-parameterized Bragg-rule stopping in TiT (T/Ti ≥ 1.5) and LiT; exact 90° dipole Larmor separation for D⁺, D₂⁺, and D₃⁺; 4-stage NEC column grading; stationary vs. rotating target heat-flux spreading; and 150° Associated Alpha Diagnostic kinematics.</p>
    </div>
    <div class="bf-scope-block">
      <h3>Numerical &amp; Experimental Verification</h3>
      <p>Thick-target rotating TiT predictions overlay directly against Vala et al. Fig. 20 (1.44 × 10¹² n/s at 250 keV, 8 mA) and Fig. 19 (125–225 keV scans). ECRIS estimates interpolate Figs. 5–7. The 3D CAD assembly is parametrically generated in build123d (900+ solids → STEP &amp; Khronos-validated glTF 2.0) using published HV deck (3584 × 3784 × 3857 mm), 1205 mm clearance, 2818 mm beam axis, and 200 cm / 150° AAD dimensions.</p>
    </div>
    <div class="bf-scope-block">
      <h3>What Is Omitted</h3>
      <p>Self-consistent 3D space-charge PIC optics through the extraction meniscus and quadrupole triplets, transient 3D CFD water cooling inside the rotating copper backing, multi-hour tritium depletion kinetics in TiT, and hall-wide Monte Carlo neutron skyshine and activation transport.</p>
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

// Persistent HUD & View Popover Controls
for (const btn of root.querySelectorAll<HTMLButtonElement>('[data-lens]')) {
  btn.addEventListener('click', () => {
    lens = btn.dataset.lens as StageLens;
    syncStage();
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

for (const btn of root.querySelectorAll<HTMLButtonElement>('[data-tab]')) {
  btn.addEventListener('click', () => {
    activeTab = btn.dataset.tab as RailTab;
    if ((activeTab === 'explore' || activeTab === 'lab') && activeModel !== 'ipr') {
      activeModel = 'ipr';
      stage.setModel('ipr');
      syncStage();
    }
    syncTabs();
    renderRail();
  });
}
viewBtn.addEventListener('click', () => {
  const open = Boolean(viewPopover.hidden);
  viewPopover.hidden = !open;
  viewBtn.classList.toggle('is-active', open);
  viewBtn.setAttribute('aria-expanded', String(open));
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
  const tag = (ev.target as HTMLElement | null)?.tagName;
  if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
  if (ev.code === 'Space') {
    ev.preventDefault();
    stage.setPanMode(true);
    panBadge.hidden = false;
    return;
  }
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
