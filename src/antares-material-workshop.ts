import { thermalRange } from './antares-thermal.js';

export const QUALIFICATION_RECORDS = [
  {
    id: 'md',
    label: 'Recorded periodic MD',
    temperature: '1500 K target mean',
    specimen: '864-atom periodic perfect crystal',
    range: '4.227 W/(m K); no qualified bulk interval',
  },
  {
    id: 'coupon',
    label: 'Assumed coupon evidence',
    temperature: '850–1000 K',
    specimen: 'Dense SiC coupon; stated orientation and preparation',
    range: '25–45 W/(m K); assumed conservative teaching range',
  },
  {
    id: 'room',
    label: 'Assumed room-temperature evidence',
    temperature: '300 K',
    specimen: 'Dense SiC coupon',
    range: '100–150 W/(m K); assumed teaching range',
  },
] as const;
export function qualificationChoice(temperature: number, record: string, reason: string) {
  if (!Number.isFinite(temperature) || temperature <= 0) return false;
  const covered = temperature >= 850 && temperature <= 1000;
  return (
    record === (covered ? 'coupon' : 'none') && reason === (covered ? 'conditions' : 'outside')
  );
}
export const THERMAL_PRACTICE = [
  {
    name: 'Case 1 / thermal margin',
    a: { k: 40, hot: 850, spread: 25, containment: true },
    b: { k: 40, hot: 800, spread: 25, containment: true },
  },
  {
    name: 'Case 2 / containment',
    a: { k: 40, hot: 800, spread: 25, containment: true },
    b: { k: 80, hot: 850, spread: 25, containment: false },
  },
] as const;
export function thermalPracticeResult(index: number) {
  const task = THERMAL_PRACTICE[index];
  if (!task) throw new RangeError('Unknown thermal practice case.');
  const assess = (candidate: typeof task.a | typeof task.b) => {
    const range = thermalRange(candidate.k, candidate.hot, candidate.spread);
    return {
      margin: range.worst.marginK,
      work: range.nominal.workBoundW / 1000,
      pass: range.marginPass && range.boundPass && candidate.containment,
    };
  };
  const a = assess(task.a),
    b = assess(task.b);
  return {
    a,
    b,
    choice: a.pass ? 'a' : b.pass ? 'b' : 'none',
    reason: index === 0 ? 'margin' : 'containment',
  };
}
export const MATERIAL_REFINEMENT = {
  coarseK: 1510.5883161571003,
  fineK: 1511.18114776062,
  toleranceK: 1,
} as const;
const readNumber = (input: HTMLInputElement) =>
  input.value.trim() === '' ? NaN : Number(input.value);
export function mountMaterialWorkshop(host: HTMLElement) {
  const doc = host.ownerDocument,
    root = doc.createElement('details');
  root.className = 'material-workshop';
  root.id = 'material-workshop';
  root.innerHTML = `<summary>Build the explanation: forces, evidence, and a design input</summary>
 <h4>1 / Follow one microscopic step</h4><p>An interatomic potential gives energy U from atom positions. Its gradient gives force: F = −∇U.</p>
 <p>The integrator updates velocity and position from force and mass. Sampled kinetic energy gives temperature after the appropriate degrees of freedom are counted.</p>
 <p>Kinetic temperature uses T = 2E(kin)/(f kB). E(kin) is the sum of ½mv². The count f gives independent velocity components.</p>
 <p>For three atoms in three dimensions, removal of center-of-mass motion gives f = 3 × 3 − 3 = 6.</p>
 <p>With kB = 8.617333262 × 10⁻⁵ eV/K and E(kin) = 0.38778 eV, this example gives approximately 1500 K.</p>
 <p>This calculation is an example, not a SiC record. Constraints and removal of other motion change f. One small sample does not show that the atoms are at equilibrium.</p>
 <p>The reservoirs exchange energy with atoms. Interactions move energy through the crystal. Reservoir energy slopes and temperature gradients give the transport estimate.</p>
 <label for="material-displacement">Illustrative pair displacement from equilibrium / normalized units</label><input id="material-displacement" type="range" min="-1" max="1" value="0.5" step="0.1"><p id="material-force-reading" role="status"></p>
 <p>This spring example uses U = x²/2 and F = −x. It is not the SiC Tersoff potential or a temperature calculation.</p>
 <p>Static relaxation seeks a local energy minimum. Finite-temperature MD samples motion. Neither static vacancy energy nor sparse snapshots determine conductivity.</p>
 <p>Method references: <a href="https://docs.lammps.org/fix_nve.html">LAMMPS time integration</a>, <a href="https://docs.lammps.org/compute_temp.html">kinetic temperature</a>, and <a href="https://docs.lammps.org/fix_langevin.html">reservoir forces and energy tally</a>.</p>
 <h4>2 / Choose evidence for a stated use</h4><p>Use a dense SiC slab at the task temperature. Select evidence before choosing a conductivity range.</p>
 <p>Only the MD row is a recorded calculation. Both coupon rows are assumed examples, not measurements or Antares specifications.</p>
 <div class="material-table"><table><caption>Different evidence has different applicability</caption><thead><tr><th>Record</th><th>Temperature</th><th>Specimen</th><th>Value or range</th></tr></thead><tbody>${QUALIFICATION_RECORDS.map((r) => `<tr><th scope="row">${r.label}</th><td>${r.temperature}</td><td>${r.specimen}</td><td>${r.range}</td></tr>`).join('')}</tbody></table></div>
 <label for="material-use-temperature">Task temperature</label><select id="material-use-temperature"><option value="900">900 K</option><option value="1200">1200 K</option></select>
 <label for="material-qualified-record">Evidence choice</label><select id="material-qualified-record"><option value="">Choose evidence</option>${QUALIFICATION_RECORDS.map((r) => `<option value="${r.id}">${r.label}</option>`).join('')}<option value="none">None covers this use</option></select>
 <label for="material-qualified-reason">Main reason</label><select id="material-qualified-reason"><option value="">Choose a reason</option><option value="conditions">Specimen and temperature match; use the stated conservative range</option><option value="outside">No record covers the task temperature and specimen together</option><option value="largest">Choose the largest conductivity to maximize margin</option><option value="screens">Passed local MD screens establish a bulk input</option></select>
 <button id="material-qualify">Check this evidence choice</button><p id="material-qualification-feedback" role="status"></p>
 <p>A real input needs traceable specimen preparation, temperature dependence, uncertainty, orientation, and independent evidence. A passed teaching task is not material approval.</p>
 <p>The engineering activity below is a different sensitivity example. Its initial conductivity of 50 W/(m K) and ±20% variation give 40–60 W/(m K).</p><p>That range does not come from this assumed 25–45 W/(m K) coupon evidence. This evidence choice does not give approval for that engineering input.</p>
 <h4>3 / Perform a numerical check</h4><p>These recorded runs start from the same prepared state and sample 30 ps. Time steps are 0.075 fs and 0.0375 fs.</p><p>Their mean temperatures are 1510.588 K and 1511.181 K. The teaching comparison tolerance is 1 K.</p>
 <p>Calculate the absolute change. Decide whether this pair meets the tolerance. <a href="/data/antares-sic-prepared-0075.json" download>Download 0.075 fs</a>. <a href="/data/antares-sic-prepared-00375.json" download>Download 0.0375 fs</a>.</p>
 <label for="material-refinement-change">Absolute change / K</label><input id="material-refinement-change" type="number" min="0" step="0.1">
 <label for="material-refinement-verdict">Numerical conclusion</label><select id="material-refinement-verdict"><option value="">Choose a conclusion</option><option value="pass">The mean-temperature difference is below the teaching tolerance; physical accuracy remains unverified</option><option value="accuracy">The pair establishes experimental accuracy</option></select>
 <label for="material-sampling-unit">The 30 ps and 480 ps records share one trajectory. How many independent trajectories does that pair establish?</label><select id="material-sampling-unit"><option value="">Choose a count</option><option value="one">One trajectory, not an independent pair</option><option value="two">Two independent trajectories</option></select>
 <button id="material-check-numerics">Check the numerical reasoning</button><p id="material-numerical-feedback" role="status"></p>
 <p>The <a href="/data/antares-sic-pilot.json" download>original 0.3 fs pilot</a> failed energy screens. Its cell and preparation differ from this pair.</p><p>Do not call that pilot a matched coarse run. A refinement difference does not bound every numerical error or establish experimental agreement.</p>
 <h4>4 / Reproduce one short transport record</h4>
 <p>The existing runner uses a 0.075 fs step, a periodic 3 × 3 × 12 SiC cell, and seed 829173.</p>
 <ol><li>Verify the potential hash and pinned environment.</li><li>Relax the crystal, equilibrate its volume at 1500 K, then fix that volume.</li><li>Apply the 1600 K and 1400 K reservoirs with 0.1 ps damping.</li><li>Discard the drive stage before measuring.</li><li>Record reservoir energy and spatial temperature for 400,000 steps, equal to 30 ps.</li><li>Analyze both periodic heat paths and keep failed checks.</li></ol>
 <p><a href="https://github.com/noahsong-sdg/steezy-physics-sims/blob/c7a2e421de292689d2fb5dc75ab045c64836011a/scripts/antares/sic_transport.py">Read the exact runner and generated input stages</a>. <a href="https://github.com/noahsong-sdg/steezy-physics-sims/blob/c7a2e421de292689d2fb5dc75ab045c64836011a/scripts/antares/requirements.lock">Read the pinned packages</a>.</p>
 <p><a href="/data/antares-sic-run-recipe.txt" download>Download the annotated run and analysis recipe</a>.</p>
 <p>Compare invariant checks and declared observables. Different machines need not produce bitwise identical trajectories.</p>`;
  host.append(root);
  const get = <E extends HTMLElement>(id: string) => root.querySelector<E>(`#${id}`)!;
  const force = () => {
    const x = Number(get<HTMLInputElement>('material-displacement').value);
    get('material-force-reading').textContent =
      `Displacement ${x.toFixed(1)}. Energy ${((x * x) / 2).toFixed(3)}. Force ${(-x).toFixed(1)}. ${x === 0 ? 'The restoring force is zero.' : 'The restoring force points toward equilibrium.'}`;
  };
  get('material-displacement').addEventListener('input', force);
  force();
  get('material-qualify').addEventListener('click', () => {
    const t = Number(get<HTMLSelectElement>('material-use-temperature').value),
      passed = qualificationChoice(
        t,
        get<HTMLSelectElement>('material-qualified-record').value,
        get<HTMLSelectElement>('material-qualified-reason').value,
      );
    get('material-qualification-feedback').textContent =
      `${passed ? 'This choice is consistent.' : 'Reconsider specimen, temperature, and uncertainty.'} ${t === 900 ? 'The assumed coupon range covers this teaching case. Use its lower endpoint for the worst thermal margin.' : 'No supplied record qualifies a 1200 K bulk input. Request applicable evidence rather than extrapolating silently.'} No value is sent to the engineering model.`;
  });
  for (const id of [
    'material-use-temperature',
    'material-qualified-record',
    'material-qualified-reason',
  ])
    get(id).addEventListener('change', () => {
      get('material-qualification-feedback').textContent =
        'Choice changed. Check the evidence again.';
    });
  get('material-check-numerics').addEventListener('click', () => {
    const passed =
      Math.abs(
        readNumber(get<HTMLInputElement>('material-refinement-change')) -
          Math.abs(MATERIAL_REFINEMENT.coarseK - MATERIAL_REFINEMENT.fineK),
      ) < 0.005 &&
      get<HTMLSelectElement>('material-refinement-verdict').value === 'pass' &&
      get<HTMLSelectElement>('material-sampling-unit').value === 'one';
    get('material-numerical-feedback').textContent =
      `${passed ? 'Numerical reasoning is consistent.' : 'Recalculate and distinguish trajectory count from record count.'} |1510.588 − 1511.181| ≈ 0.593 K, less than 1 K. The nested records establish one trajectory. Neither result establishes experimental accuracy.`;
  });
  for (const id of [
    'material-refinement-change',
    'material-refinement-verdict',
    'material-sampling-unit',
  ])
    get(id).addEventListener('input', () => {
      get('material-numerical-feedback').textContent =
        'Answer changed. Check the numerical reasoning again.';
    });
  return root;
}

export function mountThermalPractice(host: HTMLElement) {
  const doc = host.ownerDocument,
    root = doc.createElement('details');
  root.className = 'material-workshop';
  root.id = 'thermal-transfer-task';
  root.innerHTML = `<summary>Defend a new choice with calculated evidence</summary><p>These cases use the existing slab and ideal engine. They are assumed teaching cases.</p>
 <p>Targets: minimum margin 100 K, ideal work bound 30 kW, and a mandatory containment screen. Containment is a supplied assumption, not calculated here.</p>
 <label for="thermal-practice-case">Practice case</label><select id="thermal-practice-case">${THERMAL_PRACTICE.map((c, i) => `<option value="${i}">${c.name}</option>`).join('')}</select><p id="thermal-practice-inputs"></p>
 <label for="thermal-practice-margin">Candidate A: minimum margin / K</label><input id="thermal-practice-margin" type="number" step="0.1">
 <label for="thermal-practice-work">Candidate A: ideal work bound / kW</label><input id="thermal-practice-work" type="number" step="0.01">
 <label for="thermal-practice-choice">Which candidate meets all three screens?</label><select id="thermal-practice-choice"><option value="">Choose a candidate</option><option value="a">A</option><option value="b">B</option><option value="none">Neither</option></select>
 <label for="thermal-practice-reason">Which requirement excludes the other candidate?</label><select id="thermal-practice-reason"><option value="">Choose a requirement</option><option value="margin">Minimum thermal margin</option><option value="containment">Mandatory containment screen</option><option value="work">Actual delivered work is guaranteed</option></select>
 <button id="thermal-practice-check">Check the calculated decision</button><p id="thermal-practice-feedback" role="status"></p>
 <p>Then explain the benefit, active constraint, and missing evidence to a reviewer. This numerical practice does not certify engineering competence.</p>`;
  host.append(root);
  const get = <E extends HTMLElement>(id: string) => root.querySelector<E>(`#${id}`)!;
  const emit = (passed: boolean) =>
    doc.dispatchEvent(
      new doc.defaultView!.CustomEvent('antares-learning-check', {
        detail: { id: 'engineering-decision', passed },
      }),
    );
  const reset = () => {
    emit(false);
    get('thermal-practice-feedback').textContent =
      'Calculate the endpoints before checking the decision.';
  };
  const show = () => {
    const c = THERMAL_PRACTICE[Number(get<HTMLSelectElement>('thermal-practice-case').value)];
    const describe = (x: typeof c.a | typeof c.b) =>
      `${x.hot} K hot side, κ ${x.k} W/(m K), ±${x.spread}%, containment ${x.containment ? 'passes' : 'fails'}`;
    get('thermal-practice-inputs').textContent =
      `A: ${describe(c.a)}. B: ${describe(c.b)}. Compute κ(low), ΔT = 5000/κ(low), margin = 1100 − T(hot) − ΔT, and work = 50(1 − 300/T(hot)) kW.`;
    for (const id of [
      'thermal-practice-margin',
      'thermal-practice-work',
      'thermal-practice-choice',
      'thermal-practice-reason',
    ])
      get<HTMLInputElement | HTMLSelectElement>(id).value = '';
    reset();
  };
  get('thermal-practice-case').addEventListener('change', show);
  for (const id of [
    'thermal-practice-margin',
    'thermal-practice-work',
    'thermal-practice-choice',
    'thermal-practice-reason',
  ])
    for (const event of ['input', 'change']) get(id).addEventListener(event, reset);
  get('thermal-practice-check').addEventListener('click', () => {
    const r = thermalPracticeResult(Number(get<HTMLSelectElement>('thermal-practice-case').value));
    const passed =
      Math.abs(readNumber(get<HTMLInputElement>('thermal-practice-margin')) - r.a.margin) < 0.15 &&
      Math.abs(readNumber(get<HTMLInputElement>('thermal-practice-work')) - r.a.work) < 0.02 &&
      get<HTMLSelectElement>('thermal-practice-choice').value === r.choice &&
      get<HTMLSelectElement>('thermal-practice-reason').value === r.reason;
    get('thermal-practice-feedback').textContent =
      `${passed ? 'Calculated decision check passed.' : 'Recheck the endpoint and all mandatory requirements.'} A: ${r.a.margin.toFixed(1)} K minimum margin, ${r.a.work.toFixed(2)} kW work bound. B: ${r.b.margin.toFixed(1)} K, ${r.b.work.toFixed(2)} kW. Candidate ${r.choice.toUpperCase()} meets the supplied screens. Delivered work remains unverified.`;
    emit(passed);
  });
  show();
}
