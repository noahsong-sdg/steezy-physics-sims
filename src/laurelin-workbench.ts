import {
  LAURELIN_DEFAULTS,
  PULSE_PHASES,
  simulateLaurelin,
  type LaurelinConfig,
} from './laurelin-physics.js';
import { mountLaurelinLearning, LAURELIN_DECISIONS } from './laurelin-learning.js';
import {
  LAURELIN_COMPONENTS,
  type LaurelinComponentId,
  type LaurelinSceneController,
} from './laurelin-scene.js';
export type LaurelinWorkbenchOptions = {
  document: Document;
  createScene: (
    canvas: HTMLCanvasElement,
    onInspect: (id: LaurelinComponentId) => void,
  ) => LaurelinSceneController;
  modelSource: string;
  requestFrame: (callback: (time: number) => void) => unknown;
};
type LaurelinElements = {
  'model-source': HTMLAnchorElement;
  sliders: HTMLElement;
  controls: HTMLElement;
  plots: HTMLElement;
  model: HTMLElement;
  inspector: HTMLElement;
  'component-name': HTMLElement;
  'component-purpose': HTMLElement;
  'component-material': HTMLElement;
  'component-select': HTMLSelectElement;
  reactor: HTMLCanvasElement;
  'graphics-error': HTMLElement;
  home: HTMLButtonElement;
  play: HTMLButtonElement;
  restart: HTMLButtonElement;
  timeline: HTMLInputElement;
  reset: HTMLButtonElement;
  charts: HTMLElement;
  ledger: HTMLElement;
  validity: HTMLElement;
  clock: HTMLOutputElement;
  phase: HTMLElement;
  temperature: HTMLElement;
  density: HTMLElement;
  field: HTMLElement;
  'control-response': HTMLElement;
};
type ControlDefinition = [
  keyof LaurelinConfig,
  string,
  number,
  number,
  number,
  (value: number) => string,
  boolean?,
];
export function mountLaurelin({
  document,
  createScene,
  modelSource,
  requestFrame,
}: LaurelinWorkbenchOptions) {
  // These IDs are owned by laurelin.html; their element kinds are part of its markup contract.
  const $ = <K extends keyof LaurelinElements>(id: K) =>
      document.getElementById(id) as LaurelinElements[K],
    config = { ...LAURELIN_DEFAULTS };
  $('model-source').href = modelSource;
  const definitions: ControlDefinition[] = [
    ['temperatureKeV', 'Initial temperature', 0.5, 5, 0.1, (x) => `${x.toFixed(1)} keV`],
    ['densityM3', 'Initial D density', 20, 23, 0.1, (x) => `10${sup(x.toFixed(1))} m⁻³`, true],
    ['speedKmS', 'Speed of each plasmoid', 0, 600, 10, (x) => `${x} km/s`],
    ['compression', 'Volume compression', 1, 30, 0.5, (x) => `${x.toFixed(1)}×`],
    ['durationUs', 'Pulse duration', 25, 1000, 5, (x) => `${x} µs`],
    ['confinementUs', 'Energy confinement', 50, 2000, 25, (x) => `${x} µs`],
    ['driverEfficiency', 'Driver efficiency', 0.1, 1, 0.01, (x) => `${Math.round(x * 100)}%`],
    ['recoveryEfficiency', 'Expansion recovery', 0, 1, 0.01, (x) => `${Math.round(x * 100)}%`],
    ['frequencyHz', 'Repetition rate', 0.1, 20, 0.1, (x) => `${x.toFixed(1)} Hz`],
    ['parasiticKW', 'Steady auxiliary load', 0, 100, 1, (x) => `${x} kW`],
  ];
  const superscripts: Record<string, string> = {
    '0': '⁰',
    '1': '¹',
    '2': '²',
    '3': '³',
    '4': '⁴',
    '5': '⁵',
    '6': '⁶',
    '7': '⁷',
    '8': '⁸',
    '9': '⁹',
    '-': '⁻',
    '.': '·',
  };
  function sup(s: string) {
    return [...s].map((c) => superscripts[c] ?? c).join('');
  }
  const controls: {
    input: HTMLInputElement;
    output: HTMLOutputElement;
    key: keyof LaurelinConfig;
    format: (value: number) => string;
    log?: boolean;
  }[] = [];
  for (const [key, name, min, max, step, format, log] of definitions) {
    const label = document.createElement('label'),
      line = document.createElement('span'),
      output = document.createElement('output'),
      input = document.createElement('input');
    const id = `parameter-${key}`;
    input.id = id;
    label.htmlFor = id;
    output.htmlFor.value = id;
    line.append(document.createTextNode(name), output);
    input.type = 'range';
    input.min = String(min);
    input.max = String(max);
    input.step = String(step);
    input.value = String(log ? Math.log10(config[key]) : config[key]);
    output.value = format(log ? Math.log10(config[key]) : config[key]);
    input.addEventListener('input', () => {
      const value = Number(input.value);
      config[key] = log ? 10 ** value : value;
      output.value = format(value);
      recalculate();
    });
    label.append(line, input);
    $('sliders').append(label);
    controls.push({ input, output, key, format, log });
  }
  let result = simulateLaurelin(config),
    fraction = 0,
    playing = false,
    lastTime: number | null = null,
    frameQueued = false,
    scene: LaurelinSceneController | undefined;
  function openPanel(id: 'controls' | 'plots' | 'model' | 'inspector' | null) {
    const experiment = id === 'controls' || id === 'plots';
    for (const key of ['controls', 'plots', 'model', 'inspector'] as const)
      $(key).hidden = experiment ? key !== 'controls' && key !== 'plots' : key !== id;
    for (const button of document.querySelectorAll<HTMLButtonElement>('[data-panel]')) {
      const panel = button.dataset.panel;
      if (isPanelId(panel)) button.setAttribute('aria-expanded', String(!$(panel).hidden));
    }
  }
  function inspectComponent(id: LaurelinComponentId) {
    const [name, purpose, material] = LAURELIN_COMPONENTS[id];
    $('component-name').textContent = name;
    $('component-purpose').textContent = purpose;
    $('component-material').textContent = material;
    openPanel('inspector');
    const record = LAURELIN_DECISIONS[id],
      detail = document.getElementById('component-decision') ?? document.createElement('div');
    detail.id = 'component-decision';
    detail.innerHTML = `<h3>Judge a design choice</h3><p><strong>Boundary:</strong> ${record.boundary}</p><p><strong>Options:</strong> ${record.options}</p><p><strong>Constraint:</strong> ${record.constraint}</p><p><strong>Failure:</strong> ${record.failure}</p><p><strong>Evidence:</strong> ${record.evidence}</p>`;
    const effect = document.createElement('button');
    effect.textContent = 'Examine the related model input';
    effect.addEventListener('click', () => openControl(record.control));
    detail.append(effect);
    $('inspector').append(detail);
    $('inspector').querySelector('button')!.focus();
  }
  for (const [id, [name]] of Object.entries(LAURELIN_COMPONENTS)) {
    const option = document.createElement('option');
    option.value = id;
    option.textContent = name;
    $('component-select').append(option);
  }
  $('component-select').addEventListener('change', () => {
    const id = $('component-select').value;
    if (isComponentId(id)) inspectComponent(id);
  });
  for (const button of document.querySelectorAll<HTMLButtonElement>('[data-panel]'))
    button.addEventListener('click', () => {
      const panel = button.dataset.panel;
      if (isPanelId(panel)) openPanel($(panel).hidden ? panel : null);
    });
  for (const button of document.querySelectorAll('[data-close]'))
    button.addEventListener('click', () => openPanel(null));
  try {
    scene = createScene($('reactor'), inspectComponent);
  } catch (error) {
    console.error('Laurelin graphics initialization failed', error);
    $('graphics-error').hidden = false;
  }
  $('home').addEventListener('click', () => scene?.home());
  $('play').addEventListener('click', () => {
    if (fraction >= 1) fraction = 0;
    playing = !playing;
    $('play').textContent = playing ? 'Pause' : 'Play';
    lastTime = null;
    scheduleFrame();
  });
  $('restart').addEventListener('click', () => {
    fraction = 0;
    playing = false;
    $('play').textContent = 'Play';
    draw();
  });
  $('timeline').addEventListener('input', () => {
    fraction = Number($('timeline').value);
    playing = false;
    $('play').textContent = 'Play';
    draw();
  });
  $('reset').addEventListener('click', () => {
    Object.assign(config, LAURELIN_DEFAULTS);
    for (const c of controls) {
      const value = c.log ? Math.log10(config[c.key]) : config[c.key];
      c.input.value = String(value);
      c.output.value = c.format(value);
    }
    recalculate();
  });
  const number = (value: number | null, unit = '') =>
    value === null
      ? 'Unsupported'
      : `${Math.abs(value) >= 1e6 ? value.toExponential(2) : value.toLocaleString(undefined, { maximumSignificantDigits: 3 })}${unit}`;
  function plot(
    title: string,
    key: 'temperatureKeV' | 'densityM3' | 'neutronRateS',
    color: string,
    unit: string,
  ) {
    const values = result.samples.map((s) => s[key]).filter((x) => x !== null),
      max = Math.max(...values, 1e-30);
    let pen = false,
      path = '';
    for (const s of result.samples) {
      const value = s[key];
      if (value === null) {
        pen = false;
        continue;
      }
      path += `${pen ? 'L' : 'M'}${(s.fraction * 250 + 30).toFixed(2)},${(106 - (90 * value) / max).toFixed(2)}`;
      pen = true;
    }
    return `<figure><figcaption>${title}<span>Peak ${number(max, unit)}</span></figcaption><svg viewBox="0 0 290 129" role="img" aria-label="${title} over pulse time. Linear scale, zero to ${max} ${unit}"><path d="M30 14V106H280" fill="none" stroke="#35483c"/><text x="26" y="116" fill="#adbcaf" font-size="9">0</text><text x="238" y="123" fill="#adbcaf" font-size="9">${config.durationUs} µs</text><path d="${path}" fill="none" stroke="${color}" stroke-width="1.8"/><line class="plot-cursor" x1="30" x2="30" y1="14" y2="106"/></svg></figure>`;
  }
  function openControl(key: keyof LaurelinConfig) {
    openPanel('controls');
    document.getElementById(`parameter-${key}`)?.focus();
  }
  function applyCase(values: Partial<LaurelinConfig>) {
    Object.assign(config, LAURELIN_DEFAULTS, values);
    for (const c of controls) {
      const value = c.log ? Math.log10(config[c.key]) : config[c.key];
      c.input.value = String(value);
      c.output.value = c.format(value);
    }
    recalculate();
    openPanel('controls');
  }
  function recalculate() {
    result = simulateLaurelin(config);
    updateResults();
    draw();
  }
  function updateResults() {
    $('charts').innerHTML =
      plot('Temperature', 'temperatureKeV', '#d7b777', ' keV') +
      plot('D density', 'densityM3', '#b0c6ad', ' m⁻³') +
      plot('D–D neutron rate', 'neutronRateS', '#d4a891', ' s⁻¹');
    const thermalInput = result.initialJ + result.mergeJ + result.compressionJ;
    const peak = Math.max(...result.samples.map((s) => s.temperatureKeV));
    $('control-response').textContent =
      `Current response · Peak ${number(peak, ' keV')} · Nonfusion net ${number(result.netNonfusionJ / 1000, ' kJ per pulse')}. See the traces below or beside these inputs.`;
    const rows: [string, number | null][] = [
      ['Initial thermal energy', result.initialJ],
      ['Merge heating', result.mergeJ],
      ['Compression work in', result.compressionJ],
      ['Expansion work out', result.expansionJ],
      ['Confinement loss', result.lossJ],
      ['Remaining thermal energy', result.remainingJ],
      ['Thermal balance residual', result.energyResidualJ],
      ['Plasma driver input', result.driverJ],
      ['Driver conversion loss', result.driverJ - thermalInput],
      ['Expansion return', result.recoveredJ],
      ['Unrecovered expansion work', result.expansionJ - result.recoveredJ],
      ['Auxiliary load', result.parasiticJ],
      ['Nonfusion net', result.netNonfusionJ],
      ['Charged fusion energy (not coupled)', result.chargedJ],
      ['Neutron energy (not recovered)', result.neutronJ],
    ];
    $('ledger').innerHTML = rows
      .map(
        ([label, v]) => `<dt>${label}</dt><dd>${number(v === null ? null : v / 1000, ' kJ')}</dd>`,
      )
      .join('');
    const note = result.unsupportedSteps
      ? 'D–D yield is unavailable because part of this pulse does not stay within the 0.2–100 keV fit limits.'
      : !result.diagnosticValid
        ? 'The D–D yield exceeds the low-burn approximation, which uses negligible fusion heating. A coupled burn calculation is necessary.'
        : 'D–D yield uses a low-burn estimate. The model does not calculate fusion electricity.';
    $('validity').textContent =
      `${note} Burn fraction: ${result.burnFraction === null ? 'unsupported' : number(result.burnFraction * 100, '%')}. The thermal balance excludes fusion heating. Electrical fusion recovery remains unsolved.`;
  }
  function draw() {
    const state =
      result.samples[
        Math.min(result.samples.length - 1, Math.round(fraction * (result.samples.length - 1)))
      ];
    $('timeline').value = String(fraction);
    $('clock').value = `${state.timeUs.toFixed(1)} µs`;
    $('phase').textContent = PULSE_PHASES[state.phase];
    $('temperature').textContent = state.temperatureKeV.toFixed(2);
    $('density').textContent = state.densityM3.toExponential(1);
    $('field').textContent = state.balanceFieldT.toFixed(2);
    for (const line of document.querySelectorAll('.plot-cursor')) {
      line.setAttribute('x1', String(30 + fraction * 250));
      line.setAttribute('x2', String(30 + fraction * 250));
    }
    scene?.update(state, config);
  }
  function frame(time: number) {
    frameQueued = false;
    if (!playing) {
      lastTime = null;
      return;
    }
    if (lastTime !== null) {
      fraction = Math.min(1, fraction + (time - lastTime) / 10000);
      if (fraction === 1) {
        playing = false;
        $('play').textContent = 'Play';
      }
    }
    lastTime = time;
    draw();
    scheduleFrame();
  }
  function scheduleFrame() {
    if (playing && !frameQueued) {
      frameQueued = true;
      requestFrame(frame);
    }
  }
  mountLaurelinLearning(document, applyCase, openControl);
  updateResults();
  draw();
  return {
    get result() {
      return result;
    },
    get fraction() {
      return fraction;
    },
  };
}

function isComponentId(value: string): value is LaurelinComponentId {
  return Object.hasOwn(LAURELIN_COMPONENTS, value);
}
function isPanelId(
  value: string | undefined,
): value is 'controls' | 'plots' | 'model' | 'inspector' {
  return value === 'controls' || value === 'plots' || value === 'model' || value === 'inspector';
}
