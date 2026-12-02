import { antaresLesson, lessonValue, type AntaresComponentId } from './antares-lessons.js';

export type PlantAccountInput = {
  heat: number;
  turbine: number;
  compressor: number;
  generatorEfficiency: number;
  plantUse: number;
};
/** All powers use kW. Compressor work returns to the working fluid. */
export function plantAccount(p: PlantAccountInput) {
  if (
    Object.values(p).some((value) => !Number.isFinite(value)) ||
    p.heat <= 0 ||
    p.compressor < 0 ||
    p.turbine < p.compressor ||
    p.turbine - p.compressor > p.heat ||
    p.generatorEfficiency < 0 ||
    p.generatorEfficiency > 1 ||
    p.plantUse < 0
  )
    throw new RangeError('Invalid plant energy account.');
  const shaft = p.turbine - p.compressor,
    gross = shaft * p.generatorEfficiency;
  if (p.plantUse > gross) throw new RangeError('Plant use exceeds gross electricity.');
  const cooler = p.heat - shaft,
    generatorLoss = shaft - gross,
    net = gross - p.plantUse,
    rejected = cooler + generatorLoss + p.plantUse;
  return { shaft, gross, cooler, generatorLoss, net, rejected, residual: p.heat - net - rejected };
}
export const PLANT_ACCOUNT_CASES: readonly PlantAccountInput[] = [
  { heat: 100, turbine: 40, compressor: 15, generatorEfficiency: 0.9, plantUse: 5 },
  { heat: 120, turbine: 50, compressor: 18, generatorEfficiency: 0.92, plantUse: 8 },
  { heat: 80, turbine: 32, compressor: 12, generatorEfficiency: 0.85, plantUse: 3 },
];
type Decision = {
  inputs: readonly [number, number];
  costs: readonly [number, number];
  costName: string;
  costUnit: string;
  limits: readonly [number, number];
  budgets: readonly [number, number];
  direction: 'minimum' | 'maximum';
  metric: string;
  unit: string;
  measure?: 'input';
  boundary: string;
  failure: string;
  evidence: string;
};
/** Second constraints are supplied examples, not calculated hardware properties. */
export const COMPONENT_DECISIONS: Record<AntaresComponentId, Decision> = {
  shield: {
    inputs: [2, 4],
    costs: [20, 40],
    costName: 'Assumed shield mass',
    costUnit: 'kg',
    limits: [0.15, 0.03],
    budgets: [30, 50],
    direction: 'maximum',
    metric: 'Uncollided fraction',
    unit: '',
    boundary: 'Compare attenuation and mass together. Neither candidate establishes outside dose.',
    failure: 'Streaming through a penetration can defeat a bulk-thickness argument.',
    evidence:
      'Energy-dependent transport, penetrations, scattered radiation, and dose measurements.',
  },
  drums: {
    inputs: [0.995, 0.98],
    costs: [1, 2],
    costName: 'Assumed absorber allocation',
    costUnit: 'relative units',
    limits: [0.95, 0.8],
    budgets: [1.5, 3],
    direction: 'maximum',
    metric: 'Population ratio after 20 generations',
    unit: '',
    boundary:
      'These supplied k values are analysis cases, not physical drum angles or shutdown margins.',
    failure: 'Insufficient control authority can prevent the required neutron population decrease.',
    evidence: 'Neutron transport, measured control worth, timing, and feedback coefficients.',
  },
  core: {
    inputs: [25, 100],
    costs: [20, 40],
    costName: 'Assumed material cost',
    costUnit: 'relative units',
    limits: [0.5, 0.15],
    budgets: [30, 50],
    direction: 'maximum',
    metric: 'Slab temperature difference',
    unit: 'K',
    boundary:
      'Both candidates are assumed to meet the same containment requirement. Conductivity alone cannot establish containment.',
    failure: 'A coating defect can compromise retention even when heat conduction is sufficient.',
    evidence:
      'Temperature-dependent properties, irradiation tests, interfaces, and coating-integrity evidence.',
  },
  pipes: {
    inputs: [400, 900],
    costs: [20, 40],
    costName: 'Assumed installed mass',
    costUnit: 'kg',
    limits: [350, 800],
    budgets: [30, 50],
    direction: 'minimum',
    metric: 'Assumed transferable heat',
    unit: 'W',
    measure: 'input',
    boundary:
      'Heat capacities and mass are supplied assumptions. The lesson calculates necessary vapor flow, not capacity.',
    failure: 'Insufficient liquid return can cause evaporator dryout.',
    evidence:
      'Capillary pressure, return losses, orientation, startup, and heat-transfer capacity tests.',
  },
  exchanger: {
    inputs: [0.01, 0.002],
    costs: [2, 6],
    costName: 'Assumed gas pressure loss',
    costUnit: 'kPa',
    limits: [12, 3],
    budgets: [3, 7],
    direction: 'maximum',
    metric: 'Temperature difference at 1,000 W',
    unit: 'K',
    boundary:
      'Pressure loss is a supplied constraint. This resistance equation does not calculate it.',
    failure: 'Excessive pressure loss can consume the benefit through more compressor work.',
    evidence: 'Gas flow, heat-transfer area, wall properties, and pressure-loss measurements.',
  },
  cycle: {
    inputs: [600, 1000],
    costs: [600, 1000],
    costName: 'Required source temperature',
    costUnit: 'K',
    limits: [45, 60],
    budgets: [650, 1100],
    direction: 'minimum',
    metric: 'Reversible efficiency bound',
    unit: '%',
    boundary:
      'This screens reservoir assumptions only. A higher bound does not establish a better real Brayton cycle.',
    failure: 'A source temperature limit can rule out the higher-temperature assumption.',
    evidence:
      'Compressor and turbine maps, pressure losses, recuperator performance, and material limits.',
  },
  power: {
    inputs: [80, 95],
    costs: [2, 4],
    costName: 'Assumed equipment cost',
    costUnit: 'relative units',
    limits: [750, 900],
    budgets: [3, 5],
    direction: 'minimum',
    metric: 'Delivered electrical power',
    unit: 'W',
    boundary: 'Input stays at 1,000 W. Plant loads remain outside this component equation.',
    failure: 'Equipment heat or a protection fault can restrict electrical delivery.',
    evidence:
      'Efficiency maps, cooling capacity, voltage range, protection, and load-response tests.',
  },
};
export function decisionCase(id: AntaresComponentId, index: number) {
  const d = COMPONENT_DECISIONS[id];
  if (!d || !Number.isInteger(index) || index < 0 || index > 1)
    throw new RangeError('Unknown component decision case.');
  const limit = d.limits[index],
    budget = d.budgets[index];
  const candidates = d.inputs.map((input, i) => {
    const output = d.measure === 'input' ? input : lessonValue(id, input),
      meetsMetric = d.direction === 'maximum' ? output <= limit : output >= limit;
    return { input, output, cost: d.costs[i], feasible: meetsMetric && d.costs[i] <= budget };
  });
  return { ...d, limit, budget, candidates };
}
const number = (value: number) => Number(value.toPrecision(5)).toString();

export function mountComponentDecision(
  host: HTMLElement,
  id: AntaresComponentId,
  onApply: (value: number) => void,
) {
  let index = 0;
  function draw() {
    const d = decisionCase(id, index),
      lesson = antaresLesson(id);
    host.innerHTML = `<details class="component-decision"><summary>Defend a component choice</summary><p>These are assumed screening cases, not Antares specifications. Choose a candidate before you examine the answer.</p><label>Requirement set <select data-decision-set><option value="0">Initial case</option><option value="1">Changed requirement</option></select></label><p>${d.metric}: ${d.direction} ${d.limit} ${d.unit}. ${d.costName}: maximum ${d.budget} ${d.costUnit}.</p><table><thead><tr><th>Candidate</th><th>${lesson.control} / ${lesson.unit || 'dimensionless'}</th><th>${d.costName} / ${d.costUnit}</th><th>Inspect</th></tr></thead><tbody>${d.candidates.map((c, i) => `<tr><th><label><input type="radio" name="decision-${id}" value="${i}"> ${i === 0 ? 'A' : 'B'}</label></th><td>${c.input}</td><td>${c.cost}</td><td><button type="button" data-decision-apply="${i}">Set this input</button></td></tr>`).join('')}</tbody></table><button type="button" data-decision-check>Check this choice</button><p data-decision-feedback role="status"></p><p><strong>Boundary:</strong> ${d.boundary}</p><p><strong>Failure mechanism:</strong> ${d.failure}</p><p><strong>Evidence needed:</strong> ${d.evidence}</p><label>Explain the benefit, active constraint, and missing evidence.<textarea data-decision-reason rows="3"></textarea></label><p class="process-provenance">This explanation is for review with an engineer. Text entry does not earn a learning check.</p></details>`;
    const select = host.querySelector<HTMLSelectElement>('[data-decision-set]')!;
    select.value = String(index);
    select.addEventListener('change', () => {
      index = Number(select.value);
      draw();
      host.querySelector<HTMLDetailsElement>('details')!.open = true;
    });
    host
      .querySelectorAll<HTMLButtonElement>('[data-decision-apply]')
      .forEach((button) =>
        button.addEventListener('click', () =>
          onApply(d.candidates[Number(button.dataset.decisionApply)].input),
        ),
      );
    host.querySelectorAll<HTMLInputElement>('input[type=radio]').forEach((radio) =>
      radio.addEventListener('change', () => {
        host.querySelector('[data-decision-feedback]')!.textContent =
          'Choice changed. Check this choice again.';
      }),
    );
    host.querySelector('[data-decision-check]')!.addEventListener('click', () => {
      const choice = host.querySelector<HTMLInputElement>('input:checked'),
        feedback = host.querySelector<HTMLElement>('[data-decision-feedback]')!;
      if (!choice) {
        feedback.textContent = 'Choose a candidate first.';
        return;
      }
      const c = d.candidates[Number(choice.value)];
      feedback.textContent = `${c.feasible ? 'This candidate meets both supplied requirements.' : 'This candidate fails at least one supplied requirement.'} ${d.candidates.map((candidate, i) => `${i === 0 ? 'A' : 'B'}: ${d.metric} ${number(candidate.output)} ${d.unit}; ${d.costName} ${candidate.cost} ${d.costUnit}; ${candidate.feasible ? 'feasible' : 'infeasible'}.`).join(' ')} Explain why the changed requirement changes the choice.`;
    });
  }
  draw();
}

export function mountPlantAccount(host: HTMLElement) {
  host.innerHTML = `<details class="plant-account"><summary>Close one plant energy account</summary><p>This assumed steady-state account connects heat, work, electricity, and rejection. It is not an Antares performance prediction.</p><p>The compressor returns work to the gas. The cycle cooler removes heat input minus net shaft work.</p><label>Practice case <select data-account-case>${PLANT_ACCOUNT_CASES.map((_, i) => `<option value="${i}">Case ${i + 1}</option>`).join('')}</select></label><p data-account-inputs></p><p>Predict net delivery: subtract compressor work, generator loss, and plant use from turbine work.</p><label>Net delivery / kW <input data-account-answer type="number" step="any"></label><button type="button" data-account-check>Check the balance</button><p data-account-feedback role="status"></p><div data-account-result hidden></div><label>Explain where every rejected kilowatt goes.<textarea rows="3"></textarea></label><p class="process-provenance">Practice does not earn a competence check. Ask an engineer to review the explanation.</p></details>`;
  const select = host.querySelector<HTMLSelectElement>('[data-account-case]')!,
    answer = host.querySelector<HTMLInputElement>('[data-account-answer]')!,
    feedback = host.querySelector<HTMLElement>('[data-account-feedback]')!,
    result = host.querySelector<HTMLElement>('[data-account-result]')!;
  function update() {
    const p = PLANT_ACCOUNT_CASES[Number(select.value)];
    host.querySelector('[data-account-inputs]')!.textContent =
      `Heat input ${p.heat} kW; turbine work ${p.turbine} kW; compressor work ${p.compressor} kW; generator efficiency ${p.generatorEfficiency * 100}%; plant use ${p.plantUse} kW.`;
    answer.value = '';
    feedback.textContent = '';
    result.hidden = true;
    result.replaceChildren();
  }
  select.addEventListener('change', update);
  answer.addEventListener('input', () => {
    feedback.textContent = 'Prediction changed. Check the balance again.';
    result.hidden = true;
    result.replaceChildren();
  });
  host.querySelector('[data-account-check]')!.addEventListener('click', () => {
    if (answer.value.trim() === '' || !Number.isFinite(answer.valueAsNumber)) {
      feedback.textContent = 'Enter a finite prediction first.';
      return;
    }
    const p = PLANT_ACCOUNT_CASES[Number(select.value)],
      a = plantAccount(p),
      correct = Math.abs(answer.valueAsNumber - a.net) <= 0.01;
    feedback.textContent = `${correct ? 'The prediction agrees within 0.01 kW.' : 'Recalculate the net delivery.'} Net shaft work is turbine work minus compressor work. Generator loss and plant use reduce delivery.`;
    const rows = [
      ['Net shaft work', a.shaft],
      ['Gross electricity', a.gross],
      ['Cycle cooler', a.cooler],
      ['Generator heat loss', a.generatorLoss],
      ['Plant-use heat', p.plantUse],
      ['Net delivery', a.net],
      ['Total rejected heat', a.rejected],
      ['Balance residual', a.residual],
    ] as const;
    result.innerHTML = `<table><caption>One common account / kW</caption><tbody>${rows.map(([name, value]) => `<tr><th>${name}</th><td>${number(value)}</td></tr>`).join('')}</tbody></table><p>Heat input = net delivery + cycle cooler + generator heat loss + plant-use heat.</p><p>${p.heat} = ${number(a.net)} + ${number(a.cooler)} + ${number(a.generatorLoss)} + ${p.plantUse} kW.</p><p>All plant use becomes heat in this example. Recuperation transfers heat internally and does not add external energy.</p>`;
    result.hidden = false;
  });
  update();
}
