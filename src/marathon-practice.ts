export interface FuelAccountInput {
  burnGDay: number;
  burnFraction: number;
  exhaustRecovery: number;
  breedingRatio: number;
  extractionEfficiency: number;
  delayDays: number;
  days: number;
  initialG: number;
}
/** A constant-rate account with immediate exhaust return and an initially empty extraction queue. */
export function fuelAccount(c: FuelAccountInput) {
  if (
    !Object.values(c).every(Number.isFinite) ||
    c.burnGDay < 0 ||
    c.burnFraction <= 0 ||
    c.burnFraction > 1 ||
    c.exhaustRecovery < 0 ||
    c.exhaustRecovery > 1 ||
    c.breedingRatio < 0 ||
    c.extractionEfficiency < 0 ||
    c.extractionEfficiency > 1 ||
    c.delayDays < 0 ||
    c.days < 0 ||
    c.initialG < 0
  )
    throw new RangeError(
      'Fuel account needs finite nonnegative rates, times, inventory, and valid fractions.',
    );
  const feed = c.burnGDay / c.burnFraction,
    unburned = feed - c.burnGDay,
    returned = unburned * c.exhaustRecovery;
  const draw = feed - returned,
    bred = c.burnGDay * c.breedingRatio,
    usable = bred * c.extractionEfficiency;
  const processedDays = Math.max(0, c.days - c.delayDays),
    received = usable * processedDays;
  const queued = bred * Math.min(c.days, c.delayDays),
    exhaustLoss = (unburned - returned) * c.days;
  const extractionLoss = bred * (1 - c.extractionEfficiency) * processedDays,
    burned = c.burnGDay * c.days;
  const available = c.initialG - draw * c.days + received;
  const minimumInitial = Math.max(draw * Math.min(c.days, c.delayDays), draw * c.days - received);
  const residual =
    c.initialG + bred * c.days - (available + queued + exhaustLoss + extractionLoss + burned);
  const result = {
    feed,
    returned,
    draw,
    bred,
    usable,
    received,
    queued,
    exhaustLoss,
    extractionLoss,
    burned,
    available,
    minimumInitial,
    residual,
  };
  if (!Object.values(result).every(Number.isFinite))
    throw new RangeError('Fuel account exceeds the finite numerical range.');
  return result;
}

/** Saved output from simulateCoupledTarget, not measurements or qualified operating limits. */
export const BEAM_PRACTICE_RECORDS = [
  {
    id: 'A',
    duty: 1,
    neutrons: 58822972410.86181,
    temperatureK: 495.11008918968446,
    beamJ: 200,
    remaining: 0.9925382896821391,
  },
  {
    id: 'B',
    duty: 0.5,
    neutrons: 29466176089.021675,
    temperatureK: 434.4070059902541,
    beamJ: 100,
    remaining: 0.996262110755302,
  },
  {
    id: 'C',
    duty: 0.25,
    neutrons: 14746838506.133642,
    temperatureK: 379.65677846925473,
    beamJ: 50,
    remaining: 0.998129300157834,
  },
] as const;
export const BEAM_REQUIREMENTS = [
  { maxK: 450, minNeutrons: 2e10, minRemaining: 0.995 },
  { maxK: 500, minNeutrons: 4e10, minRemaining: 0.99 },
  { maxK: 400, minNeutrons: 2e10, minRemaining: 0.995 },
] as const;
export function beamPracticeChoices(requirement: (typeof BEAM_REQUIREMENTS)[number]) {
  return BEAM_PRACTICE_RECORDS.filter(
    (r) =>
      r.temperatureK <= requirement.maxK &&
      r.neutrons >= requirement.minNeutrons &&
      r.remaining >= requirement.minRemaining,
  ).map((r) => r.id);
}
const defaults: FuelAccountInput = {
  burnGDay: 1,
  burnFraction: 0.05,
  exhaustRecovery: 0.99,
  breedingRatio: 1.2,
  extractionEfficiency: 0.95,
  delayDays: 5,
  days: 30,
  initialG: 15,
};
const format = (n: number) => n.toLocaleString('en-US', { maximumFractionDigits: 3 });
export function mountMarathonPractice(
  host: HTMLElement,
  topic: 'all' | 'fuel' | 'beam' | 'checks' | 'drive' = 'all',
) {
  const doc = host.ownerDocument,
    root = doc.createElement('section');
  root.dataset.marathonPractice = '';
  root.innerHTML = `<h3>From a process map to an engineering choice</h3>
 <p>These examples use declared assumptions. They do not calculate Marathon plant performance or establish material service limits.</p>
 <details data-practice-topic="fuel"><summary>Follow fuel rates and extraction delay</summary>
 <p>Burn means tritium consumed by fusion. The feed also contains unburned tritium, which can return through exhaust processing.</p>
 <p>Assume constant rates, immediate exhaust return, no decay, and no initial tritium in the blanket extraction queue.</p>
 <p>Newly bred tritium becomes available after the extraction delay. The account permits a negative balance to identify an infeasible operating schedule.</p>
 <fieldset><legend>Assumed 30-day operating case</legend>
 <label>Burn / g per day <input data-fuel="burnGDay" type="number" min="0" max="5" step="0.1" value="1"></label>
 <label>Burn fraction <input data-fuel="burnFraction" type="number" min="0.01" max="1" step="0.01" value="0.05"></label>
 <label>Exhaust recovery fraction <input data-fuel="exhaustRecovery" type="number" min="0" max="1" step="0.01" value="0.99"></label>
 <label>Bred tritium per burned tritium <input data-fuel="breedingRatio" type="number" min="0" max="2" step="0.05" value="1.2"></label>
 <label>Extraction efficiency <input data-fuel="extractionEfficiency" type="number" min="0" max="1" step="0.01" value="0.95"></label>
 <label>Extraction delay / days <input data-fuel="delayDays" type="number" min="0" max="30" step="1" value="5"></label>
 <label>Initial available tritium / g <input data-fuel="initialG" type="number" min="0" max="1000" step="1" value="15"></label></fieldset>
 <p>Predict the minimum initial supply. Include losses from exhaust recovery and extraction.</p>
 <label>Your minimum supply / g <input data-fuel-answer type="number" min="0" step="0.01"></label>
 <button type="button" data-fuel-check>Compare the account</button><p data-fuel-feedback role="status"></p>
 <details><summary>Examine the calculated account</summary><dl data-fuel-result></dl>
 <p>Feed = burn / burn fraction. Net draw = feed − returned exhaust.</p>
 <p>Available(t) = initial − net draw × t + usable breeding rate × max(0, t − delay).</p>
 <p>Minimum initial supply is the largest deficit before breeding returns or at the end of the 30-day case.</p></details>
 <p>Decision task: compare 5-day and 10-day delays with unchanged breeding. Explain why an adequate breeding ratio can still require external initial fuel.</p></details>
 <details data-practice-topic="beam"><summary>Choose a beam-target operating case</summary>
 <p>Compare the complete 3-second cycle: 2 seconds of exposure and 1 second of cooldown. Duty changes beam-on time within exposure.</p>
 <p>All records use 100 keV, 1 mA, a 1 cm² footprint, and a 1-second pulse period.</p>
 <p>Temperature is the largest saved temperature. Remaining loading is the final mean tritium site fraction.</p>
 <table><caption>Saved coupled teaching-model results</caption><thead><tr><th>Case</th><th>Duty</th><th>Neutrons / cycle</th><th>Temperature / K</th><th>Beam energy / J</th><th>Remaining loading</th></tr></thead>
 <tbody>${BEAM_PRACTICE_RECORDS.map((r) => `<tr><th>${r.id}</th><td>${r.duty}</td><td>${r.neutrons.toExponential(3)}</td><td>${format(r.temperatureK)}</td><td>${r.beamJ}</td><td>${format(100 * r.remaining)}%</td></tr>`).join('')}</tbody></table>
 <p data-beam-requirement></p><label>Candidate <select data-beam-answer><option value="">Choose a candidate</option><option>A</option><option>B</option><option>C</option><option value="none">None meets every requirement</option></select></label>
 <button type="button" data-beam-check>Compare the constraints</button><button type="button" data-beam-next>Use different requirements</button><p data-beam-feedback role="status"></p>
 <p>The limits are task assumptions, not measured LiT limits. Good sampled temperatures do not establish an adequate resolved peak or target lifetime.</p>
 <details><summary>Reproduce these records</summary><p>Use <code>simulateCoupledTarget</code> with <code>DEFAULT_FUSION_BEAM</code> and <code>DEFAULT_COUPLED_TARGET</code>.</p>
 <p>Beam overrides: <code>stoppingModel: geant4-bragg; materialColumnM2: 1e22; targetColumnM2: 1e22; exposureS: 2; beamCurrentA: 0.001; beamAreaM2: 0.0001</code>.</p>
 <p>Target overrides: <code>depthCells: 4; backingCells: 2; samples: 20; cooldownS: 1; maxStepS: 0.1; replacementProbability: 0.6</code>.</p>
 <p>Set <code>pulseDuty</code> to 1, 0.5, and 0.25. All other defaults remain unchanged. Coefficients remain uncalibrated scenario inputs.</p></details>
 <p>Explain why the greatest initial neutron rate need not give the best feasible operating choice. State the next measurement you need.</p></details>
 <details data-practice-topic="checks"><summary>Check a numerical result before using it</summary>
 <p>This constructed example holds physical inputs fixed. Coarse, medium, and fine calculations give 110, 105, and 104 K temperature rise.</p>
 <p>The decision permits a 2% medium-to-fine difference. A source measurement gives 90 ± 2 K under the stated matched conditions.</p>
 <label>Medium-to-fine difference / % of fine <input data-refine-answer type="number" min="0" step="0.01"></label>
 <label>Conclusion <select data-refine-claim><option value="">Choose a conclusion</option><option value="validated">Agreement between grids proves physical accuracy</option><option value="numeric">The numerical screen passes, but measured agreement remains unsupported</option></select></label>
 <button type="button" data-refine-check>Examine the conclusion</button><p data-refine-feedback role="status"></p>
 <p>A stable result can still disagree with a measurement. Obtain model and measurement uncertainty before deciding why they differ.</p></details>
 <details data-practice-topic="drive"><summary>Explain a new drive case</summary>
 <p>An axial magnetic field remains on. Radial drive current is zero. The initially stationary gas has no other torque input.</p>
 <label>Prediction <select data-drive-answer><option value="">Choose a prediction</option><option value="field">The field alone supplies continued drive torque</option><option value="zero">The J × B drive torque is zero</option></select></label>
 <button type="button" data-drive-check>Examine the mechanism</button><p data-drive-feedback role="status"></p>
 <p>Then compare powered and unpowered runs in the rotation tutorial. Explain ion motion, neutral motion, heat, and model limits.</p></details>
 <p>These are practice checks. They do not certify understanding. Explain each choice to an independent reviewer.</p>
 <p>Continue with <a href="/tutorial-05.html">fuel supply</a>, <a href="/tutorial-06.html">numerical evidence</a>, or <a href="/tutorial-07.html">beam-target choices</a>.</p>`;
  for (const section of root.querySelectorAll<HTMLElement>('[data-practice-topic]'))
    section.hidden = topic !== 'all' && section.dataset.practiceTopic !== topic;
  host.append(root);
  const get = <T extends HTMLElement>(selector: string) => root.querySelector<T>(selector)!;
  const value = () => {
    const c = { ...defaults };
    for (const input of root.querySelectorAll<HTMLInputElement>('[data-fuel]'))
      c[input.dataset.fuel as keyof FuelAccountInput] = input.valueAsNumber;
    return c;
  };
  const drawFuel = () => {
    get('[data-fuel-feedback]').textContent = '';
    try {
      const c = value(),
        r = fuelAccount(c),
        rows: [string, number, string][] = [
          ['Feed', r.feed, 'g/day'],
          ['Returned exhaust', r.returned, 'g/day'],
          ['Net draw', r.draw, 'g/day'],
          ['Raw breeding', r.bred, 'g/day'],
          ['Usable breeding after delay', r.usable, 'g/day'],
          ['Received by day 30', r.received, 'g'],
          ['Still in extraction queue', r.queued, 'g'],
          ['Exhaust loss', r.exhaustLoss, 'g'],
          ['Extraction loss', r.extractionLoss, 'g'],
          ['Burned', r.burned, 'g'],
          ['Available on day 30', r.available, 'g'],
          ['Minimum initial supply', r.minimumInitial, 'g'],
          ['Mass-balance residual', r.residual, 'g'],
        ];
      get('[data-fuel-result]').innerHTML = rows
        .map(([label, n, unit]) => `<dt>${label}</dt><dd>${format(n)} ${unit}</dd>`)
        .join('');
      if (c.initialG < r.minimumInitial)
        get('[data-fuel-feedback]').textContent =
          'The assumed initial supply cannot maintain this schedule. A negative account indicates missing supply, not negative physical inventory.';
    } catch {
      get('[data-fuel-result]').replaceChildren();
      get('[data-fuel-feedback]').textContent =
        'Use finite nonnegative inputs and fractions between zero and one. Burn fraction must exceed zero.';
    }
  };
  for (const input of root.querySelectorAll<HTMLInputElement>('[data-fuel]'))
    input.addEventListener('input', drawFuel);
  get('[data-fuel-answer]').addEventListener('input', () => {
    get('[data-fuel-feedback]').textContent = 'Prediction changed. Check the minimum supply again.';
  });
  get('[data-fuel-check]').addEventListener('click', () => {
    try {
      const expected = fuelAccount(value()).minimumInitial,
        answer = get<HTMLInputElement>('[data-fuel-answer]').valueAsNumber;
      get('[data-fuel-feedback]').textContent =
        Number.isFinite(answer) && Math.abs(answer - expected) <= 0.02
          ? `The calculation agrees: ${format(expected)} g. Explain which time sets the largest deficit.`
          : `Calculate the largest supply deficit. The account gives ${format(expected)} g. Explain the delay and loss terms.`;
    } catch {
      drawFuel();
    }
  });
  let beamCase = 0;
  const drawBeam = () => {
    const r = BEAM_REQUIREMENTS[beamCase];
    get('[data-beam-requirement]').textContent =
      `Assumed requirements: at least ${r.minNeutrons.toExponential(1)} neutrons, at most ${r.maxK} K saved temperature, and at least ${100 * r.minRemaining}% remaining loading.`;
    get<HTMLSelectElement>('[data-beam-answer]').value = '';
    get('[data-beam-feedback]').textContent = '';
  };
  get('[data-beam-next]').addEventListener('click', () => {
    beamCase = (beamCase + 1) % BEAM_REQUIREMENTS.length;
    drawBeam();
  });
  get('[data-beam-check]').addEventListener('click', () => {
    const feasible = beamPracticeChoices(BEAM_REQUIREMENTS[beamCase]),
      answer = get<HTMLSelectElement>('[data-beam-answer]').value;
    if (!answer) {
      get('[data-beam-feedback]').textContent = 'Choose a candidate first.';
      return;
    }
    const expected = feasible.length ? feasible.join(', ') : 'none';
    get('[data-beam-feedback]').textContent =
      `${(feasible.length ? feasible.includes(answer as 'A' | 'B' | 'C') : answer === 'none') ? 'The constraints agree with your choice.' : 'Reconsider all three constraints.'} Feasible cases: ${expected}. Explain the rejected cases and the energy cost.`;
  });
  get('[data-refine-check]').addEventListener('click', () => {
    const n = get<HTMLInputElement>('[data-refine-answer]').valueAsNumber,
      claim = get<HTMLSelectElement>('[data-refine-claim]').value;
    get('[data-refine-feedback]').textContent =
      Number.isFinite(n) && Math.abs(n - 100 / 104) < 0.02 && claim === 'numeric'
        ? 'The arithmetic and conclusion agree. The 0.962% difference passes the 2% numerical screen. It does not resolve measurement disagreement.'
        : 'Use |105 − 104| / 104 × 100 = 0.962%. Compare that numerical screen separately from the 90 ± 2 K measurement.';
  });
  get('[data-drive-check]').addEventListener('click', () => {
    get('[data-drive-feedback]').textContent =
      get<HTMLSelectElement>('[data-drive-answer]').value === 'zero'
        ? 'The drive prediction agrees. With J = 0, J × B is zero. A magnetic field alone does not supply this torque.'
        : 'Separate the field from the current. This drive requires both. No radial current means no J × B drive torque.';
  });
  for (const selector of ['beam', 'refine', 'drive'])
    for (const control of root.querySelectorAll(
      `[data-${selector}-answer],[data-${selector}-claim]`,
    ))
      control.addEventListener('change', () => {
        get(`[data-${selector}-feedback]`).textContent = 'Answer changed. Examine the case again.';
      });
  drawFuel();
  drawBeam();
  return root;
}
