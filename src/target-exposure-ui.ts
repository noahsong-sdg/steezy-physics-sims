import { caveatsLabel } from './caveats.js';
import type { simulateFusionBeam } from './fusion-reactor.js';
import {
  DEFAULT_TARGET_EXPOSURE,
  simulateTargetExposure,
  type TargetExposureConfig,
} from './target-exposure.js';
import { renderPlots } from './laboratory.js';

const make = <K extends keyof HTMLElementTagNameMap>(tag: K, text?: string) => {
  const el = document.createElement(tag);
  if (text !== undefined) el.textContent = text;
  return el;
};
const number = (n: number | null) =>
  n === null
    ? '—'
    : n === 0
      ? '0'
      : Math.abs(n) < 0.001 || Math.abs(n) >= 1e5
        ? n.toExponential(3)
        : Number(n.toPrecision(4)).toString();

export function setupTargetExposure(
  host: HTMLElement,
  {
    active = true,
    simulate = simulateTargetExposure,
  }: { active?: boolean; simulate?: typeof simulateTargetExposure } = {},
) {
  const panel = make('section'),
    heading = make('div'),
    title = make('h3', 'Exposure');
  panel.className = 'target-exposure-panel';
  heading.append(title);
  const body = make('div'),
    controls = make('div'),
    durationHost = make('div'),
    plot = make('div'),
    metrics = make('div'),
    status = make('p');
  body.className = 'target-exposure-body';
  controls.className = 'target-exposure-controls';
  plot.className = 'live-plots';
  metrics.className = 'target-exposure-metrics';
  status.setAttribute('role', 'status');
  status.className = 'instrument-note';
  durationHost.className = 'target-duration';
  controls.append(durationHost);
  const advanced = make('details'),
    advancedBody = make('div');
  advanced.append(make('summary', 'Initial state & cooldown'), advancedBody);
  const reads = new Map<keyof TargetExposureConfig, () => number>();
  let beam: ReturnType<typeof simulateFusionBeam> | null = null,
    latest: ReturnType<typeof simulateTargetExposure> | null = null,
    dirty = true;
  const fields: [
    keyof TargetExposureConfig,
    string,
    string,
    number,
    number,
    number,
    number,
    boolean,
  ][] = [
    ['arealHeatCapacityJm2K', 'Areal heat capacity', 'J m⁻² K⁻¹', 2, 6, 0.01, 4, true],
    ['heatTransferWM2K', 'Effective cooling conductance', 'W m⁻² K⁻¹', 0, 20000, 100, 5000, false],
    ['coolantK', 'Coolant bath', '°C', -20, 200, 1, 20, false],
    ['initialK', 'Initial bulk temperature', '°C', -20, 200, 1, 20, false],
    ['cooldownS', 'After beam shutoff', 's', 0, 200, 1, 20, false],
  ];
  for (const [key, label, unit, min, max, step, value, log] of fields) {
    const celsius = key === 'coolantK' || key === 'initialK';
    const box = make('div'),
      caption = make('label'),
      output = make('output'),
      input = make('input');
    box.className = 'control';
    Object.assign(input, { id: `target-${key}`, type: 'range', min, max, step, value });
    caption.htmlFor = input.id;
    caption.append(make('span', label), output);
    box.append(caption, input);
    input.setAttribute('data-range-scale', log ? 'log10' : 'linear');
    input.setAttribute('data-unit', unit);
    (['arealHeatCapacityJm2K', 'heatTransferWM2K'].includes(key) ? controls : advancedBody).append(
      box,
    );
    const read = () => {
      const value = Number(input.value);
      return log ? 10 ** value : celsius ? value + 273.15 : value;
    };
    reads.set(key, read);
    const readout = () => {
      const physical = read(),
        display = celsius ? physical - 273.15 : physical;
      output.textContent = `${number(display)} ${unit}`;
      input.setAttribute('aria-valuetext', output.textContent);
    };
    input.addEventListener('input', () => {
      readout();
      invalidate();
    });
    readout();
  }
  controls.append(advanced);
  const ledger = make('details'),
    ledgerPlot = make('div'),
    ledgerText = make('p');
  ledgerPlot.className = 'live-plots';
  ledger.append(make('summary', 'Thermal energy & fuel balance'), ledgerText, ledgerPlot);
  const notes = make('details'),
    list = make('ul');
  notes.append(
    make('summary', 'Model info'),
    make(
      'p',
      'This model treats the film and backing as one block that the beam heats and the coolant cools: Cₐ d(T − Tcool)/dt = q″ − h(T − Tcool), with time constant τ = Cₐ/h. The beam stays constant while it is on, and the coolant temperature is fixed. When the beam stops, q″ = 0 and no more neutrons are made. With h = 0 nothing is lost: the adiabatic limit. A negative heat-to-coolant value means the coolant warms an assembly that started colder. The dashed marker shows beam shutoff.',
    ),
    caveatsLabel(),
    list,
  );
  const exportButton = make('button', 'Export exposure calculation ↓');
  exportButton.type = 'button';
  exportButton.className = 'text-button';
  exportButton.disabled = true;
  const sources = make('p');
  for (const [name, url] of [
    ['Thermal approximation', 'https://arxiv.org/abs/2412.16357'],
    [
      'Target transport & lifetime',
      'https://www.sandia.gov/research/publications/details/optimization-of-target-lifetime-for-production-of-14-mev-neutrons-2020-12-15/',
    ],
  ]) {
    const a = make('a', name + ' ↗');
    a.href = url;
    sources.append(a, document.createTextNode(' · '));
  }
  notes.append(sources);
  function calculate() {
    dirty = false;
    latest = null;
    renderPlots(plot, []);
    renderPlots(ledgerPlot, []);
    metrics.replaceChildren();
    ledgerText.textContent = '';
    list.replaceChildren();
    exportButton.disabled = true;
    if (!beam) {
      status.textContent = 'No source result is available.';
      return;
    }
    try {
      const config = { ...DEFAULT_TARGET_EXPOSURE };
      for (const [key, read] of reads) config[key] = read();
      latest = simulate(beam, config);
      const temperature = {
        ...latest.curves[0],
        y: latest.curves[0].y.map((k) => k - 273.15),
        yLabel: 'Bulk assembly temperature (°C)',
      };
      renderPlots(plot, [temperature]);
      // Energy curves are available only when requested, keeping the primary view compact.
      if (ledger.open) renderPlots(ledgerPlot, latest.curves.slice(1));
      for (const [label, value] of [
        ['Peak bulk temperature', `${number(latest.peakTemperatureK - 273.15)} °C`],
        [
          'Thermal time constant',
          latest.thermalTimeConstantS === null
            ? 'Adiabatic'
            : `${number(latest.thermalTimeConstantS)} s`,
        ],
      ] as const) {
        const row = make('div');
        row.append(make('span', label), make('strong', value));
        metrics.append(row);
      }
      const f = latest.final,
        fraction = latest.fusionOnlyConsumedFraction;
      ledgerText.textContent = `Deposited energy: ${number(f.depositedEnergyJ)} J; stored-energy change: ${number(f.storedEnergyJ)} J. Heat to coolant: ${number(f.heatToCoolantJ)} J (signed); energy-balance residual: ${number(f.energyResidualJ)} J. The initial T inventory contains ${number(latest.initialTritiumNuclei)} nuclei; fusion consumes ${number(latest.fusionConsumedTritium)} (${fraction === null ? 'no loaded inventory' : number(100 * fraction) + '%'}). This model does not include isotope exchange, diffusion or renewal. It does not calculate target lifetime.`;
      list.replaceChildren(...latest.assumptions.map((text) => make('li', text)));
      status.textContent = '';
      exportButton.disabled = false;
    } catch (error) {
      latest = null;
      status.textContent = error instanceof Error ? error.message : String(error);
    }
  }
  function refresh() {
    if (active && dirty) calculate();
  }
  function invalidate() {
    dirty = true;
    latest = null;
    exportButton.disabled = !beam;
    refresh();
  }
  ledger.addEventListener('toggle', () => {
    renderPlots(ledgerPlot, []);
    if (ledger.open && latest) renderPlots(ledgerPlot, latest.curves.slice(1));
  });
  exportButton.addEventListener('click', () => {
    if (dirty) calculate();
    if (!latest) return;
    const url = URL.createObjectURL(
        new Blob([JSON.stringify({ schemaVersion: 1, source: beam!.config, ...latest }, null, 2)], {
          type: 'application/json',
        }),
      ),
      a = make('a');
    a.href = url;
    a.download = 'mass-spinner-target-exposure.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  });
  body.append(controls, plot);
  panel.append(heading, metrics, body, status, ledger, notes, exportButton);
  host.append(panel);
  refresh();
  return {
    durationHost,
    update(value: ReturnType<typeof simulateFusionBeam> | null) {
      beam = value;
      invalidate();
    },
    setActive(value: boolean) {
      active = value;
      refresh();
    },
  };
}
