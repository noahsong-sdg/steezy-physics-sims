import { equationButton } from './antares-derivations.js';
import { REACTOR_READING } from './antares-reading.js';
import { reactorChapter, reactorChoice, REACTOR_CHAPTERS } from './antares-chapters.js';
import './machine-navigation.css';
import { mountMachineNavigation } from './machine-navigation.js';
import { mountSystemMap } from './antares-system-map.js';
import './antares-system-map.css';
import { mountProcessLesson } from './antares-processes-ui.js';
import './antares-processes.css';
import './antares-material-path.css';
import './antares-transport-comparison.css';
import './antares-engineering.css';
import { mountThermalLesson } from './antares-thermal-ui.js';
import { mountVacancyLesson } from './antares-vacancies-ui.js';
import './antares.css';
import { ANTARES_LABELS, TRISO_LAYERS, flowFrame, type TrisoLayerId } from './antares-learning.js';
import {
  ANTARES_COMPONENTS,
  antaresLesson,
  lessonValue,
  lessonCurve,
  LESSON_OUTPUT,
  type AntaresComponentId,
} from './antares-lessons.js';
import { createAntaresScene, type AntaresView } from './antares-scene.js';
import {
  readSicPilot,
  readSicTransportAtoms,
  readSicVacancyTransportAtoms,
  type SicPilot,
  type SicTransportAtoms,
} from './antares-atoms.js';
import { mountAntaresWorkspace } from './antares-workspace.js';
import { LESSON_MATH, lessonCalculation, LESSON_GOALS, CYCLE_PARTS } from './antares-equations.js';
import { readSicTransport, readSicVacancyTransport } from './antares-transport.js';
import { mountTransportLesson } from './antares-transport-ui.js';
mountMachineNavigation(document.getElementById('machine-navigation')!, 'antares');
const element = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
let selected: AntaresComponentId = 'core',
  view: AntaresView = 'assembly';
const page = location.pathname.includes('materials') ? 'materials' : 'reactor';
const kept = new Map<AntaresComponentId, { input: number; value: number }>();
let scene: ReturnType<typeof createAntaresScene> | undefined;
let playing = false,
  flowEnabled = false,
  progress = 0,
  lastTime: number | undefined;
let pilot: SicPilot | SicTransportAtoms | undefined,
  atomicPlaying = false,
  atomicIndex = 0,
  lastAtomicTime = 0;
const atomicRecords = {
  vacancy: '/data/antares-sic-transport-l12-carbon-vacancy-1920ps-atoms.json',
  original: '/data/antares-sic-pilot.json',
  prepared075: '/data/antares-sic-prepared-0075.json',
  prepared0375: '/data/antares-sic-prepared-00375.json',
  transport: '/data/antares-sic-transport-l12-480ps-atoms.json',
} as const;
type AtomicRecord = keyof typeof atomicRecords;
let previousCell: { record: AtomicRecord; volume: number } | undefined;
const input = element<HTMLInputElement>('lesson-input');
const processLesson = mountProcessLesson(element('process-lesson-host'), (value) => {
  input.value = String(value);
  input.dispatchEvent(new Event('input', { bubbles: true }));
});
const systemMap = mountSystemMap(element('system-map-host'), inspect, (id) => {
  inspect(id);
  element('component-lesson').focus({ preventScroll: true });
  element('component-lesson').scrollIntoView({ block: 'start' });
});
function format(x: number) {
  return x.toLocaleString('en-US', { maximumSignificantDigits: 4 });
}
function draw() {
  const lesson = antaresLesson(selected),
    x = Number(input.value),
    y = lessonValue(selected, x),
    saved = kept.get(selected);
  processLesson.update(x);
  element('lesson-equation').innerHTML =
    `<h3>Current calculation</h3>${equationButton(selected, LESSON_MATH[selected].equation)}<p class="substitution">${lessonCalculation(selected, x)}</p>`;
  element('input-value').textContent = `${format(x)} ${lesson.unit}`;
  element('lesson-result').textContent = format(y);
  element('result-label').textContent = LESSON_OUTPUT[selected];
  element('comparison').textContent = saved
    ? `Kept: ${format(saved.input)} ${lesson.unit} → ${format(saved.value)}. Current: ${format(y)}.`
    : 'Keep a case, then change the input.';
  const curve = lessonCurve(selected),
    ys = curve.map((p) => p.y),
    ymin = Math.min(0, ...ys),
    ymax = Math.max(...ys);
  const px = (v: number) => 55 + ((v - lesson.min) / (lesson.max - lesson.min)) * 440,
    py = (v: number) => 180 - ((v - ymin) / (ymax - ymin)) * 155;
  const path = curve.map((p, i) => `${i ? 'L' : 'M'}${px(p.x)},${py(p.y)}`).join(' ');
  const svg = document.getElementById('lesson-plot')!;
  svg.innerHTML = `<title>${LESSON_OUTPUT[selected]} against ${lesson.control}</title><path class="axis" d="M55 20V180H495"/><path class="curve" d="${path}"/>${saved ? `<circle class="saved" cx="${px(saved.input)}" cy="${py(saved.value)}" r="6"/>` : ''}<circle class="current" cx="${px(x)}" cy="${py(y)}" r="5"/><text x="55" y="202">${format(lesson.min)}</text><text x="495" y="202" text-anchor="end">${format(lesson.max)}</text><text x="45" y="28" text-anchor="end">${format(ymax)}</text><text x="45" y="183" text-anchor="end">${format(ymin)}</text><text x="275" y="225" text-anchor="middle">${lesson.control} / ${lesson.unit || 'dimensionless'}</text>`;
}
function select(id: AntaresComponentId) {
  systemMap.update(id);
  selected = id;
  const lesson = antaresLesson(id);
  scene?.select(id);
  for (const [key, text] of Object.entries({
    'lesson-title': LESSON_GOALS[id],
    purpose: lesson.purpose,
    material: lesson.material,
    question: lesson.question,
    'control-label': lesson.control,
    explanation: lesson.explanation,
    limit: lesson.limit,
  }))
    element(key).textContent = text;
  const purpose = element('purpose');
  element('component-reading').innerHTML = reactorChapter(id);
  element('component-reading').querySelector('[data-chapter-parts]')!.append(purpose);
  purpose.hidden = id !== 'cycle';
  element('component-choice').innerHTML = reactorChoice(id);
  const caption = document.getElementById('response-caption');
  if (caption) caption.textContent = 'Figure 2. ' + REACTOR_CHAPTERS[id].caption;
  element<HTMLSelectElement>('reactor-component').value = id;
  if (id === 'cycle') {
    element('purpose').innerHTML = REACTOR_READING.cycle[1].replace(
      /\b(compressor|heater|turbine|cooler)\b/g,
      (name) => {
        const part = CYCLE_PARTS.find((part) => part.id === name)!;
        return `<button type="button" class="part-word" data-cycle-part="${part.id}" style="--part-color:${part.color}">${name}</button>`;
      },
    );
    for (const button of element('purpose').querySelectorAll<HTMLButtonElement>(
      '[data-cycle-part]',
    )) {
      const show = () =>
        scene?.highlightCycle(button.dataset.cyclePart as (typeof CYCLE_PARTS)[number]['id']);
      button.addEventListener('pointerenter', show);
      button.addEventListener('focus', show);
      button.addEventListener('click', show);
      button.addEventListener('pointerleave', () => scene?.highlightCycle());
      button.addEventListener('blur', () => scene?.highlightCycle());
    }
  }
  input.min = String(lesson.min);
  input.max = String(lesson.max);
  input.step = String(lesson.step);
  input.value = String(lesson.value);
  processLesson.select(id, Number(input.value));
  draw();
}
input.addEventListener('input', () => {
  playing = false;
  flowEnabled = false;
  scene?.select(selected);
  updateFlow();
  draw();
});
element('save-case').addEventListener('click', () => {
  kept.set(selected, {
    input: Number(input.value),
    value: lessonValue(selected, Number(input.value)),
  });
  draw();
});
element('reset-case').addEventListener('click', () => {
  input.value = String(antaresLesson(selected).value);
  draw();
});
function updateView() {
  const canvas = element('antares-scene');
  canvas.setAttribute(
    'aria-label',
    `${view === 'atoms' ? 'Recorded SiC atoms' : view === 'particle' ? 'Generic TRISO fuel particle' : 'Illustrative 3D reactor'}. Drag to orbit. Use arrow keys to turn and plus or minus to zoom.`,
  );
  canvas.setAttribute(
    'aria-describedby',
    view === 'atoms' ? 'scale-note atomic-context atomic-dimensions' : 'scale-note',
  );
  element('atomic-panel').hidden = view !== 'atoms';
  element('view-component-lesson').hidden = view !== 'assembly';
  element('view-layer-reading').hidden = view !== 'particle';
  element('view-material-return').hidden = view !== 'atoms';
  if (view !== 'assembly') {
    playing = false;
    flowEnabled = false;
    updateFlow();
  }
  if (view !== 'atoms') {
    atomicPlaying = false;
    updateAtomicPlayback();
  }
  for (const id of ['flow-play', 'flow-reset', 'flow-position'])
    element<HTMLInputElement>(id).disabled = view !== 'assembly';
  scene?.view(
    view,
    element<HTMLInputElement>('exploded').checked,
    element<HTMLInputElement>('cutaway').checked,
  );
  for (const id of ['exploded', 'cutaway'])
    element<HTMLInputElement>(id).disabled = view !== 'assembly';
  element('scale-note').textContent =
    view === 'atoms'
      ? 'Recorded SiC positions in angstrom. Sphere radii identify species; they are not measured atom sizes.'
      : view === 'particle'
        ? 'Generic TRISO cutaway. Layer thicknesses are enlarged for inspection; no measured size is assigned.'
        : 'Dimensions, spacing, and metal finishes are not Antares specifications.';
}
element('view-selected-layer').addEventListener('click', () => {
  const layer = document.querySelector<HTMLButtonElement>('[data-layer][aria-pressed="true"]')!
    .dataset.layer as TrisoLayerId;
  selectLayer(layer);
  element('antares-scene').focus({ preventScroll: true });
  element('antares-scene').scrollIntoView({ block: 'center' });
});
element('open-atoms').addEventListener('click', () => {
  view = 'atoms';
  updateView();
  element('antares-scene').scrollIntoView({ block: 'start' });
});
for (const id of ['cutaway', 'exploded']) element(id).addEventListener('change', updateView);
element('home').addEventListener('click', () => scene?.home());
function inspect(id: AntaresComponentId) {
  playing = false;
  flowEnabled = false;
  view = 'assembly';
  updateView();
  select(id);
  updateFlow();
}
function selectLayer(id: TrisoLayerId) {
  const layer = TRISO_LAYERS.find((item) => item.id === id)!;
  view = 'particle';
  select('core');
  updateView();
  scene?.selectLayer(id);
  element('layer-title').textContent = layer.name;
  element('layer-purpose').textContent = layer.purpose;
  for (const button of document.querySelectorAll<HTMLButtonElement>('[data-layer]'))
    button.setAttribute('aria-pressed', String(button.dataset.layer === id));
}
element('triso-layers').innerHTML = TRISO_LAYERS.map(
  (layer) =>
    `<button data-layer="${layer.id}" aria-pressed="false"><i style="background:${layer.color}"></i>${layer.name}</button>`,
).join('');
for (const button of document.querySelectorAll<HTMLButtonElement>('[data-layer]'))
  button.addEventListener('click', () => selectLayer(button.dataset.layer as TrisoLayerId));
element('component-labels').innerHTML =
  '<svg id="label-leaders" viewBox="0 0 1000 1000" preserveAspectRatio="none" aria-hidden="true"></svg>' +
  ANTARES_COMPONENTS.map(
    (item) =>
      `<button data-label="${item.id}" tabindex="-1" aria-hidden="true">${item.name}</button>`,
  ).join('');
for (const button of document.querySelectorAll<HTMLButtonElement>('[data-label]'))
  button.addEventListener('click', () => inspect(button.dataset.label as AntaresComponentId));
function updateFlow() {
  const frame = flowFrame(progress);
  if (flowEnabled && view === 'assembly' && selected !== frame.id) select(frame.id);
  element('flow-title').textContent = frame.name;
  element('flow-reading').textContent = frame.reading;
  element('flow-status').textContent = playing
    ? 'Playing explanatory sequence'
    : progress === 1
      ? 'Explanation complete'
      : 'Paused';
  element('flow-play').textContent = playing ? 'Pause explanation' : 'Play explanation';
  element('flow-play').setAttribute('aria-pressed', String(playing));
  element<HTMLInputElement>('flow-position').value = String(progress);
  scene?.showFlow(progress, flowEnabled && view === 'assembly');
}
element('flow-play').addEventListener('click', () => {
  if (progress === 1) progress = 0;
  playing = !playing;
  flowEnabled = true;
  lastTime = undefined;
  updateFlow();
});
element('flow-reset').addEventListener('click', () => {
  progress = 0;
  playing = false;
  flowEnabled = true;
  updateFlow();
});
element('flow-position').addEventListener('input', () => {
  progress = Number(element<HTMLInputElement>('flow-position').value);
  playing = false;
  flowEnabled = true;
  updateFlow();
});
try {
  scene = createAntaresScene(element<HTMLCanvasElement>('antares-scene'), inspect, selectLayer);
  element('graphics-status').textContent = 'Drag to orbit · select a component';
} catch {
  element('graphics-status').textContent =
    '3D is unavailable. Lessons and calculations remain available.';
}
element('reactor-component').innerHTML = ANTARES_COMPONENTS.map(
  (item) => `<option value="${item.id}">${item.name}</option>`,
).join('');
element('reactor-component').addEventListener('change', () =>
  inspect(element<HTMLSelectElement>('reactor-component').value as AntaresComponentId),
);
select('core');
updateView();
element('layer-title').textContent = TRISO_LAYERS[3].name;
element('layer-purpose').textContent = TRISO_LAYERS[3].purpose;
scene?.selectLayer('sic');
document.querySelector('[data-layer="sic"]')?.setAttribute('aria-pressed', 'true');
updateFlow();
function updateAtomicPlayback() {
  element('atomic-play').textContent = atomicPlaying ? 'Pause snapshots' : 'Play snapshots';
  element('atomic-play').setAttribute('aria-pressed', String(atomicPlaying));
}
function showAtomicFrame(index: number) {
  if (!pilot) return;
  atomicIndex = index;
  scene?.atomicFrame(index);
  element<HTMLInputElement>('atomic-position').value = String(index);
  const t = pilot.frames[index].timePs,
    end = pilot.frames.at(-1)!.timePs;
  element('atomic-time').textContent =
    `${format(t)} ps / ${format(end)} ps · snapshot ${index + 1} of ${pilot.frames.length}`;
  document.getElementById('atomic-cursor')?.setAttribute('d', `M${55 + (t / end) * 440} 20V155`);
}
element('atomic-position').addEventListener('input', () => {
  atomicPlaying = false;
  updateAtomicPlayback();
  if (view !== 'atoms') {
    view = 'atoms';
    updateView();
  }
  showAtomicFrame(Number(element<HTMLInputElement>('atomic-position').value));
});
element('atomic-play').addEventListener('click', () => {
  if (!pilot) return;
  view = 'atoms';
  updateView();
  if (atomicIndex === pilot.frames.length - 1) showAtomicFrame(0);
  atomicPlaying = !atomicPlaying;
  lastAtomicTime = performance.now();
  updateAtomicPlayback();
});
async function loadPilot(record: AtomicRecord) {
  atomicPlaying = false;
  updateAtomicPlayback();
  for (const button of document.querySelectorAll<HTMLButtonElement>('[data-atomic-record]'))
    button.disabled = true;
  for (const id of ['atomic-play', 'atomic-position'])
    element<HTMLInputElement>(id).disabled = true;
  element('atomic-status').textContent = 'Loading the selected numerical record…';
  try {
    const response = await fetch(atomicRecords[record]);
    if (!response.ok) throw new Error('Snapshot download failed.');
    const raw: unknown = await response.json();
    let loaded: SicPilot | SicTransportAtoms;
    if (record === 'transport' || record === 'vacancy') {
      const canonical = await fetch(
        record === 'vacancy'
          ? '/data/antares-sic-transport-l12-carbon-vacancy-1920ps.json'
          : '/data/antares-sic-transport-l12-480ps.json',
      );
      if (!canonical.ok) throw new Error('Transport record download failed.');
      const transport: unknown = await canonical.json();
      loaded =
        record === 'vacancy'
          ? readSicVacancyTransportAtoms(raw, readSicVacancyTransport(transport))
          : readSicTransportAtoms(raw, readSicTransport(transport));
    } else loaded = readSicPilot(raw);
    scene?.setAtomicData(loaded);
    pilot = loaded;
    const lengths = pilot.boundsA.map(([low, high]) => high - low),
      volume = lengths.reduce((a, b) => a * b, 1);
    const dimensions = document.getElementById('atomic-dimensions') ?? document.createElement('p');
    dimensions.id = 'atomic-dimensions';
    dimensions.className = 'note';
    const ratio =
      record.startsWith('prepared') && previousCell?.record.startsWith('prepared')
        ? ` Volume / previous prepared record: ${format(volume / previousCell.volume)}.`
        : '';
    dimensions.textContent = `Recorded cell lengths (x, y, z): ${lengths.map(format).join(' × ')} Å. Volume: ${format(volume)} Å³.${ratio} Each record is fitted to the view. Screen size does not show physical size.`;
    previousCell = { record, volume };
    element('atomic-context').after(dimensions);
    if (pilot.kind === 'sic-transport-snapshots-v1') {
      const failed = Object.values(pilot.checks).filter((passed) => !passed).length;
      element('atomic-status').textContent =
        `${pilot.parameters.atoms} atoms · ${pilot.parameters.timestep_fs} fs time step · ${format(pilot.frames.at(-1)!.timePs)} ps reservoir-driven ${record === 'vacancy' ? 'carbon-vacancy record' : 'reference'}. ${failed} local screens failed. Bulk conductivity and defect effects remain unverified.`;
    } else {
      const failed = Object.values(pilot.verification.checks).some((passed) => !passed);
      element('atomic-status').textContent =
        `${pilot.summary.atoms} atoms · ${pilot.summary.timestep_fs} fs time step · mean temperature ${format(pilot.summary.mean_temperature_K)} K. ${failed ? 'Stability screen failed.' : 'Stability screen passed.'} Energy drift: ${format(pilot.summary.energy_drift_meV_per_atom_ps)} meV/(atom ps). Conductivity remains unverified.`;
    }
    element<HTMLInputElement>('atomic-position').max = String(pilot.frames.length - 1);
    element<HTMLAnchorElement>('atomic-download').href = atomicRecords[record];
    element('atomic-notice').textContent =
      pilot.kind === 'sic-transport-snapshots-v1'
        ? `Recorded reservoir-driven positions, with no interpolation. Snapshots are ${format(pilot.frames[1].timePs - pilot.frames[0].timePs)} ps apart and do not resolve atomic vibrations or phonon propagation. Playback speed is illustrative.`
        : 'These are recorded classical MD snapshots, with no interpolation. The sampling interval does not resolve individual atomic vibrations. Playback speed is illustrative. This pilot does not calculate thermal conductivity.';
    element('atomic-context').textContent =
      record === 'vacancy'
        ? 'Complete 1920 ps carbon-vacancy record, seed 829173. This cell contains 432 silicon atoms and 431 carbon atoms. One carbon atom was removed from 864 original sites. No marker tracks the vacancy position. Gold identifies silicon; blue identifies carbon, not temperature.'
        : record === 'transport'
          ? 'Complete 480 ps reference, seed 829173. These atoms belong to the 12-cell reference, regardless of the selected transport comparison below. Gold identifies silicon; blue identifies carbon, not temperature.'
          : record === 'original'
            ? 'Original pilot: the density, box shape, and time step differ from the prepared pair. Do not interpret this as an isolated time-step comparison.'
            : 'Prepared pair: both runs use identical initial atoms, velocities, box, and 30 ps duration. Only the time step changes. The numerical screens do not validate conductivity.';
    for (const button of document.querySelectorAll<HTMLButtonElement>('[data-atomic-record]'))
      button.setAttribute('aria-pressed', String(button.dataset.atomicRecord === record));
    for (const id of ['open-atoms', 'atomic-play', 'atomic-position'])
      element<HTMLInputElement>(id).disabled = !scene;
    const end = pilot.frames.at(-1)!.timePs,
      temperatures = pilot.temperature.map((p) => p[1]);
    const low = Math.floor(Math.min(...temperatures) / 100) * 100,
      high = Math.ceil(Math.max(...temperatures) / 100) * 100;
    const path = pilot.temperature
      .map(
        ([t, temp], i) =>
          `${i ? 'L' : 'M'}${55 + (t / end) * 440},${155 - ((temp - low) / (high - low)) * 135}`,
      )
      .join(' ');
    document.getElementById('atomic-plot')!.innerHTML =
      `<title>Recorded temperature, kelvin, against time, picoseconds</title><path class="axis" d="M55 20V155H495"/><path class="curve" d="${path}"/><path id="atomic-cursor" class="snapshot-cursor"/><text x="45" y="25" text-anchor="end">${high} K</text><text x="45" y="155" text-anchor="end">${low} K</text><text x="55" y="178">0</text><text x="495" y="178" text-anchor="end">${end} ps</text>`;
    showAtomicFrame(0);
  } catch {
    element('atomic-status').textContent = pilot
      ? 'The requested record could not be loaded. The previous record remains displayed.'
      : 'The SiC snapshot record could not be loaded. No atomic result is shown.';
  } finally {
    for (const button of document.querySelectorAll<HTMLButtonElement>('[data-atomic-record]'))
      button.disabled = !scene;
    for (const id of ['atomic-play', 'atomic-position'])
      element<HTMLInputElement>(id).disabled = !scene || !pilot;
  }
}
for (const button of document.querySelectorAll<HTMLButtonElement>('[data-atomic-record]'))
  button.addEventListener(
    'click',
    () => void loadPilot(button.dataset.atomicRecord as AtomicRecord),
  );
if (page === 'materials') void loadPilot('original');
if (page === 'materials') {
  mountThermalLesson(element('thermal-host'));
  void mountTransportLesson();
  mountVacancyLesson();
}
mountAntaresWorkspace(page);
if (page === 'materials') selectLayer('sic');
window.setInterval(() => {
  if (!atomicPlaying || !pilot) return;
  const time = performance.now(),
    steps = Math.floor((time - lastAtomicTime) / 120);
  if (steps < 1) return;
  lastAtomicTime += steps * 120;
  showAtomicFrame(Math.min(atomicIndex + steps, pilot.frames.length - 1));
  if (atomicIndex === pilot.frames.length - 1) {
    atomicPlaying = false;
    updateAtomicPlayback();
  }
}, 120);
let previousLeaders = '';
scene?.onFrame((time) => {
  if (!scene) return;
  if (playing) {
    progress = Math.min(
      1,
      progress + (lastTime === undefined ? 0 : Math.min(0.1, (time - lastTime) / 1000)) / 18,
    );
    if (progress === 1) playing = false;
    updateFlow();
  }
  lastTime = time;
  const leaders: string[] = [],
    compactLabels = true;
  for (const button of document.querySelectorAll<HTMLButtonElement>('[data-label]')) {
    const id = button.dataset.label as AntaresComponentId;
    const point = scene.project(id),
      label = compactLabels ? { x: 0.5, y: 0.08 } : ANTARES_LABELS[id];
    const name = antaresLesson(id).name;
    button.textContent = point.internal ? `${name} · internal` : name;
    button.classList.toggle('is-internal', point.internal);
    button.hidden =
      (compactLabels && id !== selected) ||
      !point.visible ||
      point.x < 0 ||
      point.x > 1 ||
      point.y < 0 ||
      point.y > 1;
    button.style.left = `${label.x * 100}%`;
    button.style.top = `${label.y * 100}%`;
    if (!button.hidden)
      leaders.push(
        `<path class="${point.internal ? 'is-internal' : ''}" d="M${label.x * 1000} ${label.y * 1000}L${point.x * 1000} ${point.y * 1000}"/><circle cx="${point.x * 1000}" cy="${point.y * 1000}" r="3"/>`,
      );
    button.classList.toggle('is-selected', button.dataset.label === selected);
  }
  const markup = leaders.join('');
  if (markup !== previousLeaders) {
    document.getElementById('label-leaders')!.innerHTML = markup;
    previousLeaders = markup;
  }
});
