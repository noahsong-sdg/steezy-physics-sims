import { mountMaterialWorkshop } from './antares-material-workshop.js';
/** Questions select existing records. They do not change declared analyses. */
export const MATERIAL_QUESTIONS = [
  {
    id: 'steady',
    name: '1 / Steady flow',
    title: 'Does a longer measurement resolve the failed screen?',
    predict: 'Predict which features should become stable before you use a conductivity estimate.',
    control:
      'Compare 30 and 480 ps from the same trajectory. Keep the cell, potential, and bath settings fixed.',
    limit:
      'The longer record contains the shorter record. These measurements are not independent repeats.',
    records: [
      ['l12', 'Examine 30 ps'],
      ['l12extended', 'Examine 480 ps'],
    ],
  },
  {
    id: 'sampling',
    name: '2 / Sampling and repeats',
    title: 'Does another seed block give a similar result?',
    predict:
      'Predict whether similar means alone would establish statistical independence or sufficient sampling.',
    control:
      'Compare two complete 480 ps records. The second uses a disjoint seed block for velocities and both baths.',
    limit:
      'Two trajectories do not establish independence or bulk conductivity. Examine each record before you compare their means.',
    records: [
      ['l12extended', 'Examine seed 829173'],
      ['l12disjoint480', 'Examine seed 929173'],
    ],
  },
  {
    id: 'size',
    name: '3 / Cell size',
    title: 'Does the finite cell affect the estimate?',
    predict:
      'Predict whether a result from one short periodic box can specify a bulk material property.',
    control:
      'The numbers count crystal unit cells along one simulation box, not independent simulation boxes. Compare complete 12- and 24-cell records with fixed reservoir width. Examine the reserved 48-cell check in the record context.',
    limit:
      'The cell length changes. These are separately prepared finite cells. A passed length-model check does not establish the bulk limit.',
    records: [
      ['l12extended', 'Examine 12 cells'],
      ['l24extended', 'Examine 24 cells'],
    ],
  },
  {
    id: 'baths',
    name: '4 / Reservoir response',
    title: 'Does changing bath coupling change the result?',
    predict:
      'Predict why balanced reservoir power alone cannot establish a stable interior temperature gradient.',
    control:
      'Compare the 1920 ps reference with the 0.2 ps damping control. Only the bath damping changes within this pair.',
    limit:
      'These are single trajectories, with retained shorter prefixes. A passed sensitivity screen does not establish statistical equivalence.',
    records: [
      ['l12final', 'Examine 0.1 ps damping'],
      ['l12damping1920', 'Examine 0.2 ps damping'],
    ],
  },
  {
    id: 'defects',
    name: '5 / Defect claim',
    title: 'Does the vacancy comparison establish a material effect?',
    predict:
      'Predict whether the larger vacancy mean proves that carbon vacancies increase bulk conductivity.',
    control:
      'Compare the two complete 1920 ps cells. Examine both heat paths, both measurement halves, and the declared checks.',
    limit:
      'Atom removal also changes equilibrium volume and velocity assignment. These single trajectories lack an independent effect uncertainty estimate.',
    records: [
      ['l12final', 'Examine perfect reference'],
      ['l12vacancy1920', 'Examine carbon vacancy'],
    ],
  },
] as const;

export function materialEvidencePassed(claim: string, followup: string) {
  return claim === 'finite' && followup === 'controlled';
}

export function mountMaterialPath(section: HTMLElement, select: HTMLSelectElement) {
  const doc = section.ownerDocument,
    view = doc.defaultView!;
  const guide = doc.createElement('div');
  guide.className = 'material-investigation';
  guide.id = 'material-investigation';
  guide.innerHTML = `<p class="eyebrow">From atoms to an engineering input</p><h3>Test which simulation conditions change the conductivity estimate</h3>
 <p>Molecular dynamics (MD) advances atom positions with an interatomic potential. These records use classical MD, not density functional theory (DFT).</p>
 <details><summary>Connect this method to DFT</summary><p>DFT models electron density. Classical MD uses a specified potential to calculate forces between atoms.</p><p>This non-equilibrium molecular dynamics (NEMD) calculation imposes heat flow with hot and cold reservoirs. It estimates a finite-cell response.</p></details>
 <nav class="material-question-nav" aria-label="Materials investigation questions">${MATERIAL_QUESTIONS.map((q) => `<button data-material-question="${q.id}" aria-pressed="false">${q.name}</button>`).join('')}</nav>
 <div class="material-question"><h4 id="material-question-title"></h4><p id="material-question-predict" class="question"></p><p id="material-question-control"></p>
 <p>Choose a record to update the plots.</p><div id="material-record-pair" class="material-record-pair"></div><p id="material-active-record" role="status"></p><p id="material-question-limit" class="note"></p></div>
 <h4>Follow the calculation</h4><ol class="material-process" aria-label="From recorded atoms to evidence limits">${['Atoms', 'Reservoir energy', 'Temperature gradient', 'Estimate', 'Limits'].map((name, i) => `<li><button data-material-step="${i}" aria-pressed="false"><span>${i + 1}</span>${name}</button></li>`).join('')}</ol>
 <p id="material-process-reading" role="status"></p><button id="material-process-inspect">Examine this evidence</button>
 <details class="material-evidence-check"><summary>Do the evidence check</summary><p>The vacancy mean exceeds the perfect-cell mean. Both records pass their local screens.</p>
 <label for="material-claim">Which conclusion follows?</label><select id="material-claim"><option value="">Choose a conclusion</option><option value="bulk">Vacancies increase bulk conductivity</option><option value="finite">Finite-cell difference. Bulk effect unverified</option><option value="none">Passed screens establish the defect effect</option></select>
 <label for="material-followup">Which follow-up would strengthen the comparison?</label><select id="material-followup"><option value="">Choose a follow-up</option><option value="blocks">Call trajectory blocks independent repeats</option><option value="controlled">Independent repeats and finite-size controls</option><option value="tune">Tune the potential to match the bulk value</option></select>
 <p id="material-evidence-feedback" role="status">Choose a conclusion and a follow-up.</p></details>
 <p id="material-engineering-boundary">The next lesson uses a conductivity range specified for this example. It does not use the selected MD estimate. First examine sampling, finite-cell size, the potential, and material conditions. Local screens do not establish a material value for an engineering design.</p>
 <p class="material-next"><a href="#thermal-tradeoff">Continue to the engineering choice</a></p>`;
  select.previousElementSibling!.insertAdjacentElement('beforebegin', guide);
  const workshop = mountMaterialWorkshop(guide);
  guide.querySelector('.material-question-nav')!.before(workshop);
  const get = <T extends HTMLElement>(id: string) => guide.querySelector<T>(`#${id}`)!;
  let loading = select.disabled,
    step = 0;
  const showSelection = () => {
    get('material-active-record').textContent = loading
      ? 'Loading the selected record.'
      : `Selected record: ${select.selectedOptions[0].textContent}.`;
    for (const button of guide.querySelectorAll<HTMLButtonElement>('[data-material-record]'))
      button.setAttribute('aria-pressed', String(button.dataset.materialRecord === select.value));
    showStep(step);
  };
  const choose = (id: string) => {
    if (loading) return;
    select.value = id;
    select.dispatchEvent(new view.Event('change', { bubbles: true }));
    showSelection();
  };
  const question = (id: string) => {
    const q = MATERIAL_QUESTIONS.find((item) => item.id === id)!;
    get('material-question-title').textContent = q.title;
    get('material-question-predict').textContent = q.predict;
    get('material-question-control').textContent = q.control;
    get('material-question-limit').textContent = q.limit;
    get('material-record-pair').replaceChildren(
      ...q.records.map(([value, label]) => {
        const button = doc.createElement('button');
        button.textContent = label;
        button.dataset.materialRecord = value;
        button.disabled = loading;
        button.addEventListener('click', () => choose(value));
        return button;
      }),
    );
    for (const button of guide.querySelectorAll<HTMLButtonElement>('[data-material-question]'))
      button.setAttribute('aria-pressed', String(button.dataset.materialQuestion === id));
    showSelection();
  };
  for (const button of guide.querySelectorAll<HTMLButtonElement>('[data-material-question]'))
    button.addEventListener('click', () => question(button.dataset.materialQuestion!));
  const steps = [
    {
      text: 'Recorded positions show the simulated atoms and periodic cell. They do not directly measure conductivity.',
      target: 'transport-reference-atoms',
    },
    {
      text: 'The reservoir temperature targets are inputs. Reservoir power is a measured response, not a fixed input. The slopes of reservoir energy against time give power. Compare energy added and removed before you use either slope.',
      target: 'transport-energy',
    },
    {
      text: 'A spatial temperature profile gives two interior gradients. Compare time windows, both heat paths, and the full average.',
      target: 'transport-profile',
    },
    {
      text: 'Periodic boundaries connect the box ends. Heat has two paths between reservoirs. The estimate uses half the reservoir power for each path: κ = power / (2A|∇T|). A is the cross-sectional area. ∇T is the interior temperature gradient.',
      target: 'transport-diagnostic',
    },
    {
      text: 'Examine failed screens and sampling limits. A passed local screen does not qualify bulk conductivity or a defect effect.',
      target: 'transport-verdict',
    },
  ];
  const showStep = (index: number) => {
    step = index;
    const vacancy = select.value === 'l12vacancy1920',
      exact = vacancy || select.value === 'l12extended';
    get('material-process-reading').textContent =
      index !== 0
        ? steps[index].text
        : vacancy
          ? 'The atomic view shows the selected 1920 ps carbon-vacancy record. Positions do not directly measure conductivity.'
          : exact
            ? 'The atomic view shows the selected 480 ps reference record. Positions do not directly measure conductivity.'
            : 'Snapshots are not available for every transport record. This action opens the 480 ps reference, not the selected record.';
    get('material-process-inspect').textContent =
      index !== 0
        ? 'Examine this evidence'
        : exact
          ? 'View selected record atoms'
          : 'View 480 ps reference atoms';
    for (const button of guide.querySelectorAll<HTMLButtonElement>('[data-material-step]'))
      button.setAttribute('aria-pressed', String(Number(button.dataset.materialStep) === index));
  };
  for (const button of guide.querySelectorAll<HTMLButtonElement>('[data-material-step]'))
    button.addEventListener('click', () => showStep(Number(button.dataset.materialStep)));
  get('material-process-inspect').addEventListener('click', () => {
    if (loading) return;
    const targetId =
      step === 0 && select.value === 'l12vacancy1920'
        ? 'transport-vacancy-atoms'
        : steps[step].target;
    const target = guide.ownerDocument.getElementById(targetId)!;
    if (step === 0) target.click();
    else {
      target.setAttribute('tabindex', '-1');
      target.focus({ preventScroll: true });
      target.scrollIntoView({ block: 'center', behavior: 'auto' });
    }
  });
  const assess = () => {
    const claim = get<HTMLSelectElement>('material-claim').value,
      followup = get<HTMLSelectElement>('material-followup').value;
    const passed = materialEvidencePassed(claim, followup);
    get('material-evidence-feedback').textContent =
      !claim || !followup
        ? 'Choose a conclusion and a follow-up.'
        : passed
          ? 'Evidence check passed. Keep the finite-cell observation separate from the bulk claim. Independent repeats and controlled comparisons address different uncertainties.'
          : 'Reconsider the scope. The local screens are for these records. They do not establish a bulk defect effect or independent uncertainty.';
    guide.dispatchEvent(
      new view.CustomEvent('antares-learning-check', {
        bubbles: true,
        detail: { id: 'materials-evidence', passed },
      }),
    );
  };
  get('material-claim').addEventListener('change', assess);
  get('material-followup').addEventListener('change', assess);
  question('steady');
  showStep(0);
  return {
    setLoading(value: boolean) {
      loading = value;
      for (const button of guide.querySelectorAll<HTMLButtonElement>(
        '[data-material-record],#material-process-inspect',
      ))
        button.disabled = value;
      showSelection();
    },
  };
}
