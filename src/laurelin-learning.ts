import { simulateLaurelin, type LaurelinConfig } from './laurelin-physics.js';
import { LAURELIN_COMPONENTS, type LaurelinComponentId } from './laurelin-scene.js';

/** These choices describe evidence needs, not measured company hardware. */
export const LAURELIN_DECISIONS: Record<
  LaurelinComponentId,
  {
    boundary: string;
    options: string;
    constraint: string;
    failure: string;
    evidence: string;
    control: keyof LaurelinConfig;
  }
> = {
  formation: {
    boundary: 'Driver energy enters translating plasma.',
    options: 'Compare lower and higher plasmoid speeds with the same inventory.',
    constraint:
      'Higher speed requires more merge energy. Formation and translation are not solved circuits.',
    failure: 'A specified speed can exceed the capability of an actual driver.',
    evidence: 'Measure translation speed and electrical input at the same operating point.',
    control: 'speedKmS',
  },
  compression: {
    boundary: 'Compression adds pressure work. Expansion removes work from the plasma.',
    options: 'Compare weaker compression with stronger compression.',
    constraint:
      'Temperature benefit must be compared with compression work, confinement loss, and actual coil limits.',
    failure: 'The prescribed compression can require hardware outside its supported limits.',
    evidence:
      'Measure the field, plasma dimensions, and electrical energy during compression and recovery.',
    control: 'compression',
  },
  vessel: {
    boundary: 'The chamber separates fuel from the external environment.',
    options:
      'Compare an illustrative conductive chamber with a chamber that has electrical breaks.',
    constraint:
      'Vacuum integrity and electrical compatibility must both be established. Neither is solved here.',
    failure: 'A vacuum leak or an unintended current path can invalidate the intended pulse.',
    evidence:
      'Use leak measurements and electromagnetic analysis. Confinement time is a separate plasma-loss assumption.',
    control: 'confinementUs',
  },
  plasma: {
    boundary: 'Merge heating and compression increase thermal energy. Confinement loss removes it.',
    options: 'Compare a shorter pulse with a longer pulse at the same confinement time.',
    constraint:
      'The low-burn approximation omits fusion heating and depletion. Valid reactivity limits also apply.',
    failure: 'A pulse can leave the supported reaction-fit or low-burn range.',
    evidence:
      'Compare measured density and temperature histories with the pulse model. Check the burn fraction.',
    control: 'durationUs',
  },
  power: {
    boundary:
      'Electrical driver input supplies initial, merge, and compression energy in this simplified account.',
    options: 'Compare two assumed driver efficiencies with the same plasma history.',
    constraint:
      'An efficiency change cannot establish coil energy, switching capability, or circuit dynamics.',
    failure: 'Circuit losses or hardware limits can prevent the prescribed plasma history.',
    evidence:
      'Measure current and voltage across the driver boundary. Integrate their product over time.',
    control: 'driverEfficiency',
  },
  dc: {
    boundary: 'Only recovered electrical energy crosses the return boundary in this account.',
    options: 'Compare lower and higher assumed expansion recovery.',
    constraint:
      'Recovered energy must be compared with driver input and auxiliary energy. Fusion electricity is not calculated.',
    failure: 'A large plasma expansion energy does not establish a positive electrical return.',
    evidence:
      'Measure returned electrical energy across the protected link. Include external circuit losses and loads.',
    control: 'recoveryEfficiency',
  },
};

export const LAURELIN_EXPERIMENTS = [
  {
    id: 'compression',
    title: 'Compression and temperature',
    key: 'compression',
    inputName: 'Volume compression',
    inputUnit: '×',
    pairs: [
      [4, 10],
      [6, 14],
    ],
    metric: 'peak',
    prompt:
      'At fixed initial conditions, will stronger compression raise or lower the peak temperature?',
    explanation:
      'Compression adds pressure work. Compare the temperature trace and the additional work before choosing a compression.',
  },
  {
    id: 'confinement',
    title: 'Confinement and pulse loss',
    key: 'confinementUs',
    inputName: 'Energy confinement time',
    inputUnit: 'µs',
    pairs: [
      [750, 250],
      [1000, 400],
    ],
    metric: 'peak',
    prompt:
      'At fixed pulse duration, will shorter energy confinement time raise or lower the peak temperature?',
    explanation:
      'Shorter energy confinement time increases the power-loss rate U/τ_E at every thermal energy, lowering the peak temperature.',
  },
  {
    id: 'recovery',
    title: 'Recovery and electrical return',
    key: 'recoveryEfficiency',
    inputName: 'Recovery fraction',
    inputUnit: 'dimensionless',
    pairs: [
      [0.3, 0.8],
      [0.4, 0.9],
    ],
    metric: 'net',
    prompt:
      'With the same plasma history, will higher recovery raise or lower the nonfusion electrical net?',
    explanation:
      'Recovery changes the returned fraction of expansion work. It does not add fusion electricity or reduce driver input.',
  },
] as const;
export function laurelinExperiment(index: number, variant: number) {
  if (
    !Number.isInteger(index) ||
    index < 0 ||
    index >= LAURELIN_EXPERIMENTS.length ||
    !Number.isInteger(variant) ||
    variant < 0 ||
    variant > 1
  )
    throw new RangeError('Unknown pulse exercise.');
  const lesson = LAURELIN_EXPERIMENTS[index],
    pair = lesson.pairs[variant];
  const cases = pair.map((value) => {
    const input = { [lesson.key]: value },
      result = simulateLaurelin(input);
    const metric =
      lesson.metric === 'peak'
        ? Math.max(...result.samples.map((s) => s.temperatureKeV))
        : result.netNonfusionJ / 1000;
    return { input, result, metric };
  });
  return {
    lesson,
    cases,
    unit: lesson.metric === 'peak' ? 'keV' : 'kJ per pulse',
    direction: cases[1].metric > cases[0].metric ? 'rise' : 'fall',
  };
}
export function nonfusionExercise(variant: number) {
  if (variant !== 0 && variant !== 1) throw new RangeError('Unknown energy exercise.');
  const driver = 100,
    returned = variant === 0 ? 80 : 120,
    auxiliary = 10;
  return { driver, returned, auxiliary, net: returned - driver - auxiliary };
}

export function mountLaurelinLearning(
  doc: Document,
  apply: (values: Partial<LaurelinConfig>) => void,
  openControl: (key: keyof LaurelinConfig) => void,
) {
  const root = doc.createElement('section');
  root.id = 'pulse-learning';
  root.className = 'pulse-learning';
  root.setAttribute('aria-labelledby', 'pulse-learning-title');
  root.innerHTML = `<p class="eyebrow">Learn the pulse system</p><h2 id="pulse-learning-title">Predict a response. Check the account. Defend a choice.</h2>
 <p>Start with the three experiments. Then examine each component and explain its boundary, constraint, and required evidence.</p>
 <p>Volume compression is the initial volume divided by the compressed volume. Energy confinement time sets the loss rate: thermal energy divided by this time.</p><p>Pulse duration specifies how long the sequence takes. Recovery fraction multiplies expansion work, not fusion yield.</p>
 <p>These exercises use the existing illustrative pulse model. They do not establish a Laurelin operating point or engineering competence.</p>
 <nav aria-label="Pulse experiments">${LAURELIN_EXPERIMENTS.map((e, i) => `<button data-pulse-experiment="${i}">${e.title}</button>`).join('')}</nav>
 <h3 id="pulse-question"></h3><p id="pulse-inputs"></p>
 <label for="pulse-prediction">Predict the change from A to B<select id="pulse-prediction"><option value="">Choose a direction</option><option value="rise">Rise</option><option value="fall">Fall</option></select></label>
 <button id="pulse-compare">Calculate both cases</button><button id="pulse-new-case">Use different inputs</button>
 <p id="pulse-feedback" role="status"></p><div id="pulse-case-actions" hidden><button id="pulse-case-a">Apply A to the workbench</button><button id="pulse-case-b">Apply B to the workbench</button></div>
 <p>Explain the mechanism and one hardware limit before you read the explanation.</p><details><summary>Compare your explanation</summary><p id="pulse-explanation"></p><p>The model prescribes compression and confinement. It does not solve coil currents, plasma stability, or the recovery circuit.</p></details>
 <h3>Check an unfamiliar electrical account</h3><p>All values below are per pulse. These supplied measurements are separate from the current workbench state.</p><p>Check arithmetic first. Then check physical consistency. A supplied account can contain inconsistent measurements.</p><p id="pulse-account-inputs"></p>
 <label for="pulse-account-answer">Nonfusion electrical net / kJ<input id="pulse-account-answer" type="number" step="any"></label><button id="pulse-account-check">Check the balance</button><button id="pulse-account-new">Change the account</button><p id="pulse-account-feedback" role="status"></p>
 <details><summary>Engineering decision rubric</summary><p>Identify driver input, electrical return, and auxiliary energy. Calculate return minus driver input minus auxiliary energy.</p><p>The passive pulse model has no added fusion heating. Return cannot exceed its complete supplied energy. A positive supplied account needs investigation.</p><p>Identify a missing input or measurement error before accepting that account. Then identify omitted circuit terms and the measurements needed.</p><p>An independent reviewer must check your explanation. A numerical practice check alone does not establish understanding.</p></details>
 <h3>Examine all six component boundaries</h3><div class="pulse-component-links">${Object.keys(
   LAURELIN_DECISIONS,
 )
   .map(
     (id) =>
       `<button data-pulse-component="${id}">${LAURELIN_COMPONENTS[id as LaurelinComponentId][0]}</button>`,
   )
   .join('')}</div>
 <p id="pulse-component-reading" role="status">Select a component. Its related control will open above.</p>`;
  doc.querySelector('main')!.after(root);
  const get = <T extends HTMLElement>(id: string) => root.querySelector<T>(`#${id}`)!;
  let index = 0,
    variant = 0,
    accountVariant = 0;
  function show() {
    const exercise = laurelinExperiment(index, variant);
    get('pulse-question').textContent = exercise.lesson.prompt;
    get('pulse-inputs').textContent =
      `Only ${exercise.lesson.inputName} changes: A = ${exercise.lesson.pairs[variant][0]} ${exercise.lesson.inputUnit}. B = ${exercise.lesson.pairs[variant][1]} ${exercise.lesson.inputUnit}. Other inputs use the default pulse.`;
    get<HTMLSelectElement>('pulse-prediction').value = '';
    get('pulse-feedback').textContent = 'Record your prediction before calculating.';
    get('pulse-case-actions').hidden = true;
    get('pulse-explanation').textContent = exercise.lesson.explanation;
    for (const b of root.querySelectorAll<HTMLButtonElement>('[data-pulse-experiment]'))
      b.setAttribute('aria-pressed', String(Number(b.dataset.pulseExperiment) === index));
  }
  for (const b of root.querySelectorAll<HTMLButtonElement>('[data-pulse-experiment]'))
    b.addEventListener('click', () => {
      index = Number(b.dataset.pulseExperiment);
      show();
    });
  get('pulse-prediction').addEventListener('change', () => {
    get('pulse-feedback').textContent = 'Prediction changed. Calculate both cases again.';
    get('pulse-case-actions').hidden = true;
  });
  get('pulse-new-case').addEventListener('click', () => {
    variant = 1 - variant;
    show();
  });
  get('pulse-compare').addEventListener('click', () => {
    const prediction = get<HTMLSelectElement>('pulse-prediction').value;
    if (!prediction) {
      get('pulse-feedback').textContent = 'Choose a prediction first.';
      return;
    }
    const exercise = laurelinExperiment(index, variant);
    get('pulse-feedback').textContent =
      `${prediction === exercise.direction ? 'Prediction agrees.' : 'Prediction differs.'} A: ${exercise.cases[0].metric.toPrecision(4)} ${exercise.unit}. B: ${exercise.cases[1].metric.toPrecision(4)} ${exercise.unit}. The response ${exercise.direction === 'rise' ? 'rises' : 'falls'}. Explain why.`;
    get('pulse-case-actions').hidden = false;
  });
  for (const [id, i] of [
    ['pulse-case-a', 0],
    ['pulse-case-b', 1],
  ] as const)
    get(id).addEventListener('click', () =>
      apply(laurelinExperiment(index, variant).cases[i].input),
    );
  function showAccount() {
    const e = nonfusionExercise(accountVariant);
    get('pulse-account-inputs').textContent =
      `Driver input: ${e.driver} kJ. Electrical return: ${e.returned} kJ. Auxiliary energy: ${e.auxiliary} kJ.`;
    get<HTMLInputElement>('pulse-account-answer').value = '';
    get('pulse-account-feedback').textContent = 'Calculate the signed net, then check your result.';
  }
  get('pulse-account-check').addEventListener('click', () => {
    const answer = get<HTMLInputElement>('pulse-account-answer'),
      e = nonfusionExercise(accountVariant);
    get('pulse-account-feedback').textContent =
      answer.value === ''
        ? 'Enter a signed energy first.'
        : Math.abs(Number(answer.value) - e.net) < 1e-6
          ? `Balance agrees: ${e.returned} − ${e.driver} − ${e.auxiliary} = ${e.net} kJ. ${e.net > 0 ? 'Return exceeds supplied energy. This is not a feasible result of the passive pulse model. Find the missing input or measurement error.' : 'Explain the missing circuit terms.'}`
          : 'The balance does not agree. Subtract driver input and auxiliary energy from electrical return.';
  });
  get('pulse-account-new').addEventListener('click', () => {
    accountVariant = 1 - accountVariant;
    showAccount();
  });
  get<HTMLInputElement>('pulse-account-answer').addEventListener('input', () => {
    get('pulse-account-feedback').textContent = 'Answer changed. Check the balance again.';
  });
  for (const b of root.querySelectorAll<HTMLButtonElement>('[data-pulse-component]'))
    b.addEventListener('click', () => {
      const record = LAURELIN_DECISIONS[b.dataset.pulseComponent as LaurelinComponentId];
      get('pulse-component-reading').textContent =
        `${record.boundary} Options: ${record.options} Constraint: ${record.constraint} Failure: ${record.failure} Evidence: ${record.evidence}`;
      openControl(record.control);
    });
  show();
  showAccount();
}
