import { renderPlots } from './laboratory.js';

export interface BeamTargetReference {
  schemaVersion: number;
  qualified: boolean;
  scope: string;
  beam: {
    beamEnergyKeV: number;
    beamCurrentA: number;
    beamAreaM2: number;
    materialColumnM2: number;
    exposureS: number;
  };
  thermal: {
    filmThicknessM: number;
    backingThicknessM: number;
    cooldownS: number;
    filmConductivityWMK: number;
    backingConductivityWMK: number;
    backHeatTransferWM2K: number;
  };
  chargedFilmW: number;
  transmittedBeamW: number;
  cases: {
    id: string;
    label: string;
    densityGcm3: number;
    resolvedNuclearW: number;
    filmNeutronW: number;
    filmWorstRelativeSE: number;
    sourceSensitivityBoundK: number;
    controllerTemperatureBudgetK: number;
    curve: { timeS: number[]; maximumK: number[]; backK: number[] };
  }[];
  provenance: {
    transportRuns: number;
    thermalRuns: number;
    nativeHistories: number;
    salamanderCommit: string;
    controllerFilmCells: number;
    controllerBackingCells: number;
    controllerRelativeTolerance: number;
    controllerAbsoluteTolerance: number;
  };
}

/** Recorded native results. No interpolation into the current source settings. */
export function setupBeamTargetReference(
  host: HTMLElement,
  data: BeamTargetReference,
  existingPanel?: HTMLDetailsElement,
) {
  const doc = host.ownerDocument;
  const make = <K extends keyof HTMLElementTagNameMap>(tag: K, text?: string) => {
    const node = doc.createElement(tag);
    if (text !== undefined) node.textContent = text;
    return node;
  };
  const format = (value: number) => Number(value.toPrecision(5)).toString();
  const panel = existingPanel ?? make('details');
  panel.id = 'salamander-reference';
  panel.className = 'finite-film-reference';
  if (!existingPanel) {
    panel.append(make('summary', 'SALAMANDER beam-target reference'));
    host.append(panel);
  }
  if (
    data.schemaVersion !== 1 ||
    !data.qualified ||
    data.scope !== 'recorded-frozen-beam-target' ||
    data.cases.length !== 2 ||
    data.cases.some(
      (c) =>
        !Number.isFinite(c.controllerTemperatureBudgetK) ||
        c.controllerTemperatureBudgetK < 0 ||
        c.controllerTemperatureBudgetK >= 0.001,
    )
  ) {
    panel.append(
      make('p', 'This recorded dataset has not passed the required temperature checks.'),
    );
    return { panel, select: null };
  }
  const b = data.beam,
    t = data.thermal;
  panel.append(
    make(
      'p',
      `Recorded cases only. These curves do not follow the current controls. Source: ${format(b.beamEnergyKeV)} keV D⁺, ${format(b.beamCurrentA * 1000)} mA, ${format(b.beamAreaM2)} m² beam area.`,
    ),
    make(
      'p',
      `${format(t.filmThicknessM * 1e6)} µm Li-7/T film, ${format(t.backingThicknessM * 1000)} mm backing, ${format(b.materialColumnM2)} LiT formula units/m². Beam on: ${format(b.exposureS)} s. Cooling: ${format(t.cooldownS)} s.`,
    ),
    make(
      'p',
      'Numerical temperature checks passed for this fixed source. Experimental device validation is unavailable.',
    ),
    make(
      'p',
      'These curves are recorded. To include radiation heating in the matching live scenario, select Radiation heating in Settings.',
    ),
    make(
      'p',
      'Both backing cases use the same example thermal coefficients. The material choice changes neutron/photon transport. These are model checks, not measured LiT performance.',
    ),
  );
  const label = make('label', 'Recorded backing'),
    select = make('select'),
    readout = make('div'),
    plots = make('div');
  select.id = 'salamander-backing';
  label.htmlFor = select.id;
  plots.className = 'live-plots';
  for (const c of data.cases) {
    const option = make('option', c.label);
    option.value = c.id;
    select.append(option);
  }
  panel.append(label, select, readout, plots);
  const evidence = make('details'),
    download = make('a', 'Recorded data (JSON)'),
    source = make('a', 'SALAMANDER source');
  download.href = '/marathon-reference/salamander-beam-target.json';
  download.download = 'salamander-beam-target.json';
  source.href = `https://github.com/idaholab/SALAMANDER/tree/${data.provenance.salamanderCommit}`;
  evidence.append(
    make('summary', 'Evidence and assumptions'),
    make(
      'p',
      `${data.provenance.transportRuns} transport runs, ${data.provenance.nativeHistories.toLocaleString('en-US')} particle histories, ${data.provenance.thermalRuns} native thermal runs.`,
    ),
    make(
      'p',
      `Controller check: ${data.provenance.controllerFilmCells} film cells, ${data.provenance.controllerBackingCells} backing cells. Relative tolerance ${data.provenance.controllerRelativeTolerance}. Absolute tolerance ${data.provenance.controllerAbsoluteTolerance}.`,
    ),
    make(
      'p',
      `Film conductivity ${format(t.filmConductivityWMK)} W/(m K). Backing conductivity ${format(t.backingConductivityWMK)} W/(m K). Back cooling coefficient ${format(t.backHeatTransferWM2K)} W/(m² K).`,
    ),
    make(
      'p',
      'The fixed source uses isotropic neutron directions and local secondary-electron deposition. It has no temperature feedback or coolant-flow calculation.',
    ),
    make(
      'p',
      'Film neutron heating is resolved. Film secondary heating is bounded in temperature; its spatial map is unresolved. The conditional five-standard-error sensitivity excludes material and model uncertainty.',
    ),
    download,
    make('br'),
    source,
  );
  panel.append(evidence);
  function draw() {
    const c = data.cases.find((c) => c.id === select.value)!;
    const table = make('dl');
    for (const [name, value] of [
      ['Primary film heat', `${format(data.chargedFilmW)} W`],
      ['Transmitted beam heat at the interface', `${format(data.transmittedBeamW)} W`],
      ['Resolved nuclear heat', `${format(c.resolvedNuclearW * 1e6)} µW`],
      ['Film neutron heat', `${format(c.filmNeutronW * 1e9)} nW`],
      ['Nuclear source sensitivity bound', `${format(c.sourceSensitivityBoundK * 1e6)} µK`],
      [
        'Controller temperature comparison budget',
        `${format(c.controllerTemperatureBudgetK * 1000)} mK`,
      ],
      [
        'Worst film neutron sampling error',
        `${format(c.filmWorstRelativeSE * 100)}% standard error`,
      ],
      ['Assumed backing density', `${format(c.densityGcm3)} g/cm³`],
    ])
      table.append(make('dt', name), make('dd', value));
    readout.replaceChildren(table);
    if (panel.open)
      renderPlots(plots, [
        {
          label: 'Maximum · combined heating',
          x: c.curve.timeS,
          y: c.curve.maximumK.map((k) => k - 273.15),
          xLabel: 'Time (s)',
          yLabel: 'Temperature (°C)',
        },
        {
          label: 'Back face · combined heating',
          x: c.curve.timeS,
          y: c.curve.backK.map((k) => k - 273.15),
          xLabel: 'Time (s)',
          yLabel: 'Temperature (°C)',
        },
      ]);
  }
  select.addEventListener('change', draw);
  panel.addEventListener('toggle', () => {
    if (panel.open) draw();
  });
  draw();
  return { panel, select };
}
