import { renderPlots } from './laboratory.js';

interface EngineeringCase {
  id: string;
  label: string;
  qualified: boolean;
  temperatureConverged: boolean;
  singlePhaseLimitExceeded: boolean;
  maximumK: number;
  maximumVonMisesPa: number;
  energyResidualJ: number;
  flow: { pressureDropPa: number; pumpPowerW: number };
  curve: { timeS: number[]; maximumK: number[]; outletK: number[] };
  convergence: { radialErrorsK: number[]; timeErrorsK: number[]; temperatureGateK: number };
  balances: { netElectricEstimateJ: number };
}
export interface TargetEngineeringReference {
  schemaVersion: number;
  qualified: boolean;
  scope: string;
  cases: EngineeringCase[];
}

/** Separate scenario results. These data never replace the live target state. */
export function setupTargetEngineeringReference(
  host: HTMLElement,
  data: TargetEngineeringReference,
  existingPanel?: HTMLDetailsElement,
) {
  const doc = host.ownerDocument;
  const make = <K extends keyof HTMLElementTagNameMap>(tag: K, text?: string) => {
    const node = doc.createElement(tag);
    if (text !== undefined) node.textContent = text;
    return node;
  };
  const panel = existingPanel ?? make('details');
  panel.id = 'target-engineering-reference';
  panel.className = 'finite-film-reference';
  if (!existingPanel) {
    panel.append(make('summary', 'Target engineering scenarios'));
    host.append(panel);
  }
  const valid =
    data.schemaVersion === 1 &&
    data.qualified === false &&
    data.scope === 'recorded-target-engineering-scenarios' &&
    data.cases.length === 2 &&
    new Set(data.cases.map((c) => c.id)).size === 2 &&
    data.cases.every(
      (c) =>
        ['copper', 'stainless316'].includes(c.id) &&
        c.qualified === false &&
        c.temperatureConverged &&
        !c.singlePhaseLimitExceeded &&
        [
          c.maximumK,
          c.maximumVonMisesPa,
          c.energyResidualJ,
          c.flow.pressureDropPa,
          c.flow.pumpPowerW,
          c.balances.netElectricEstimateJ,
        ].every(Number.isFinite) &&
        c.curve.timeS.length > 1 &&
        c.curve.timeS.every(
          (t, i) => Number.isFinite(t) && (i === 0 ? t === 0 : t > c.curve.timeS[i - 1]),
        ) &&
        [c.curve.maximumK, c.curve.outletK].every(
          (values) =>
            values.length === c.curve.timeS.length &&
            values.every((v) => Number.isFinite(v) && v > 0),
        ),
    );
  if (!valid) {
    panel.append(make('p', 'These scenario results do not pass the display checks.'));
    return { panel, select: null };
  }
  panel.append(
    make(
      'p',
      'Recorded scenarios. These results do not follow the current controls. They use assumed material, channel and support properties.',
    ),
    make(
      'p',
      'The calculation includes radial heat spreading, coolant warming, pressure drop and linear elastic stress. It has no experimental device validation.',
    ),
  );
  const label = make('label', 'Engineering backing'),
    select = make('select');
  select.id = 'engineering-backing';
  label.htmlFor = select.id;
  for (const c of data.cases) {
    const option = make('option', c.label);
    option.value = c.id;
    select.append(option);
  }
  const metrics = make('p'),
    limits = make('p'),
    plots = make('div');
  plots.className = 'live-plots';
  const link = make('a', 'Download engineering scenarios');
  link.href = '/marathon-reference/target-engineering.json';
  link.download = 'target-engineering.json';
  panel.append(label, select, metrics, plots, limits, link);
  const fmt = (n: number) => Number(n.toPrecision(5)).toString();
  function update() {
    const c = data.cases.find((c) => c.id === select.value)!;
    metrics.textContent = `Peak target ${fmt(c.maximumK)} K · Sampled elastic stress ${fmt(c.maximumVonMisesPa / 1e6)} MPa · Coolant pressure drop ${fmt(c.flow.pressureDropPa)} Pa · Scenario electric balance ${fmt(c.balances.netElectricEstimateJ)} J.`;
    limits.textContent =
      'Radial and time refinement passed for maximum temperature. Depth-source, stress and material validation remain separate. No boiling, plasticity, fatigue or damage feedback is calculated.';
    limits.textContent +=
      ' Elastic stress is sampled at selected times. It is not an allowable load or a service-life prediction.';
    limits.textContent +=
      ' Electric recovery uses assumed efficiency and an ideal temperature limit. It is not a power-cycle calculation.';
    if (panel.open)
      renderPlots(plots, [
        {
          label: 'Maximum solid temperature',
          x: c.curve.timeS,
          y: c.curve.maximumK,
          xLabel: 'Time (s)',
          yLabel: 'Temperature (K)',
        },
        {
          label: 'Coolant outlet temperature',
          x: c.curve.timeS,
          y: c.curve.outletK,
          xLabel: 'Time (s)',
          yLabel: 'Temperature (K)',
        },
      ]);
  }
  select.addEventListener('change', update);
  panel.addEventListener('toggle', update);
  update();
  return { panel, select };
}
