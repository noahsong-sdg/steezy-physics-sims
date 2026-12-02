export const PROJECT_ROUTES = [
  {
    id: 'centrifuge',
    name: 'Driven centrifuge',
    prerequisite: 'Force, energy, and number fraction',
    lesson: '/guide.html',
    simulator: '/?level=2',
    first: 'Compare a powered run with zero current.',
    exit: 'Explain current, torque, rotation, and composition. Compare purity with recovery.',
  },
  {
    id: 'target',
    name: 'Beam source and target',
    prerequisite: 'Energy, power, and particle rate',
    lesson: '/tutorial-07.html',
    simulator: '/?level=2&try=beamSource',
    first: 'Keep beam energy fixed. Change current, then duty fraction.',
    exit: 'Choose a cycle using neutron output, target temperature, input energy, and changing loading.',
  },
  {
    id: 'plant',
    name: 'Fusion plant and fuel',
    prerequisite: 'Mass accounts and processing delay',
    lesson: '/start.html#plant',
    simulator: '/tutorial-05.html#chronology',
    first: 'Follow the fuel path. Change the extraction delay in the fuel account.',
    exit: 'Explain why breeding yield alone cannot establish sufficient available fuel.',
  },
  {
    id: 'antares',
    name: 'Antares reactor',
    prerequisite: 'Heat, work, and neutron multiplication',
    lesson: '/antares-reactor.html',
    simulator: '/antares-reactor.html',
    first: 'Explore the seven components. Follow heat across each boundary.',
    exit: 'Close an energy account. Explain a component choice and its active constraint.',
  },
  {
    id: 'materials',
    name: 'Materials to engineering',
    prerequisite: 'Atoms, temperature, and heat flow',
    lesson: '/antares-materials.html#material-investigation',
    simulator: '/antares-materials.html#material-investigation',
    first:
      'Compare recorded molecular dynamics results. Then test evidence for an assumed teaching case.',
    exit: 'Separate finite-cell evidence from a material property. Defend the input conditions and uncertainty.',
  },
  {
    id: 'laurelin',
    name: 'Laurelin pulse',
    prerequisite: 'Compression work and stored energy',
    lesson: '/laurelin.html',
    simulator: '/laurelin.html',
    first: 'Predict a compression response. Compare the trace and complete energy account.',
    exit: 'Explain compression, confinement loss, recovery, and why fusion energy is not delivered electricity.',
  },
  {
    id: 'mechanisms',
    name: 'Orbit filters and mechanisms',
    prerequisite: 'Mass, charge, fields, and collisions',
    lesson: '/?level=3#method-guide',
    simulator: '/?level=1',
    first: 'Choose a model from the conditions in the practice below.',
    exit: 'Reject an unsuitable model. Name the missing observable or transport calculation.',
  },
  {
    id: 'research',
    name: 'Research and numerical evidence',
    prerequisite: 'Sampling, conservation, and convergence',
    lesson: '/tutorial-06.html',
    simulator: '/?level=4',
    first: 'Compare a failed check with a refined or controlled record.',
    exit: 'Separate numerical checks from experimental accuracy and useful device performance.',
  },
] as const;

/** Cases test the scope of existing models, not separator performance. */
export const MODEL_CASES = [
  {
    id: 'orbit',
    conditions:
      'A narrow ion source has specified mass, charge, and perpendicular speed. Scattering is negligible over one orbit. Predict orbit radius.',
    model: 'gyro',
    claim: 'orbit',
    why: 'The specified-field gyro-orbit model calculates radius. Purity also needs the source distribution and collector acceptance.',
  },
  {
    id: 'equilibrium',
    conditions:
      'Ion species share a specified rotation rate. Temperatures and central composition are given. Predict equilibrium radial composition.',
    model: 'centrifuge',
    claim: 'profile',
    why: 'The equilibrium model predicts a conditional radial profile. It does not predict relaxation time or continuous product flow.',
  },
  {
    id: 'pulse',
    conditions:
      'A finite ion pulse occupies a specified double-well potential. Local binary Coulomb collisions redistribute it. Examine escape and conservation.',
    model: 'doublewell-dynamics',
    claim: 'pulse',
    why: 'The kinetic double-well model includes finite-pulse motion and local collisions. A static effective potential does not determine occupied populations.',
  },
  {
    id: 'unsupported',
    conditions:
      'A proposed factory needs guaranteed continuous throughput and product purity. Only a specified-field orbit plot is available.',
    model: 'none',
    claim: 'missing',
    why: 'None of these models qualifies that factory claim. Source, extraction, sustained operation, collection, and validation evidence are missing.',
  },
] as const;
export function checkModelCase(id: string, model: string, claim: string) {
  const item = MODEL_CASES.find((value) => value.id === id);
  if (!item) throw new RangeError('Unknown model-selection case.');
  return { passed: model === item.model && claim === item.claim, explanation: item.why };
}

export function mountProjectPractice(host: HTMLElement) {
  const doc = host.ownerDocument;
  host.innerHTML = `<h2>Choose the model before the result</h2><p>Collisionality describes how often collisions affect the motion of interest.</p><p>Read the conditions. Predict the useful output before opening a simulator.</p>
 <label>Practice case <select data-model-case>${MODEL_CASES.map((item, i) => `<option value="${item.id}">Case ${i + 1}</option>`).join('')}</select></label>
 <p data-model-conditions></p><form data-model-form>
 <label>Model <select name="model" required><option value="">Choose a model</option><option value="gyro">Specified-field gyro orbit</option><option value="centrifuge">Rotating equilibrium</option><option value="doublewell-dynamics">Collisional double-well pulse</option><option value="none">No available model supports the requested claim</option></select></label>
 <label>Supported output <select name="claim" required><option value="">Choose an output</option><option value="orbit">Conditional orbit radius</option><option value="profile">Conditional radial composition</option><option value="pulse">Finite-pulse transport and conservation</option><option value="missing">The requested performance remains unsupported</option></select></label>
 <button type="submit">Check the model choice</button><p data-model-feedback role="status"></p></form>
 <p><a href="/?level=3#method-guide" target="_top">Open the mechanism directory</a></p>
 <details><summary>Write a decision record for independent review</summary><p>A decision record states the chosen option, its reason, and the evidence still needed.</p><p>These notes are not graded. A completed form does not establish engineering competence.</p>
 <label>System or component <input data-decision="object"></label><label>Prediction and observed result <textarea data-decision="prediction"></textarea></label>
 <label>Chosen option and competing option <textarea data-decision="choice"></textarea></label><label>Active constraint and failure consequence <textarea data-decision="constraint"></textarea></label>
 <label>Evidence, units, assumptions, and uncertainty <textarea data-decision="evidence"></textarea></label><label>Model limit and next measurement <textarea data-decision="limit"></textarea></label>
 <button type="button" data-decision-export>Download this decision record</button><p data-decision-status role="status"></p>
 <p>Ask an independent reviewer to check the mechanism, balance, constraint, and evidence against an unfamiliar case.</p></details>`;
  const get = <T extends HTMLElement>(selector: string) => host.querySelector<T>(selector)!;
  const select = get<HTMLSelectElement>('[data-model-case]'),
    form = get<HTMLFormElement>('[data-model-form]');
  const clear = () => {
    get('[data-model-feedback]').textContent = '';
  };
  const change = () => {
    form.reset();
    get('[data-model-conditions]').textContent = MODEL_CASES.find(
      (item) => item.id === select.value,
    )!.conditions;
    clear();
  };
  select.addEventListener('change', change);
  form.addEventListener('change', clear);
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const result = checkModelCase(
      select.value,
      get<HTMLSelectElement>('[name=model]').value,
      get<HTMLSelectElement>('[name=claim]').value,
    );
    get('[data-model-feedback]').textContent =
      `${result.passed ? 'The choices agree with the declared conditions.' : 'Review the required output and model boundary.'} ${result.explanation} This is practice, not a competence assessment.`;
  });
  get('[data-decision-export]').addEventListener('click', () => {
    const fields = [
      ...host.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('[data-decision]'),
    ];
    const text =
      '# Engineering decision record\n\nStatus: unreviewed learner notes\n\n' +
      fields
        .map(
          (field) =>
            `${field.parentElement!.firstChild!.textContent}\n${field.value.trim() || '[Not supplied]'}\n`,
        )
        .join('\n');
    const url = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' })),
      link = doc.createElement('a');
    link.href = url;
    link.download = 'engineering-decision.txt';
    doc.body.append(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    get('[data-decision-status]').textContent = 'Decision record downloaded as unreviewed notes.';
  });
  change();
}
