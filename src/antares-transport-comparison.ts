import { transportMean, type SicTransport } from './antares-transport.js';

export interface TransportComparisonRecord {
  label: string;
  url: string;
  run: string;
  durationPs: number;
  parameters: SicTransport['parameters'];
  sourceSha256: Record<string, string>;
  values: number[][];
  fits: number[][][];
  failed: number;
}
const number = (value: number) => value.toLocaleString('en-US', { maximumSignificantDigits: 5 });
export function comparisonRecord(
  data: SicTransport,
  label: string,
  url: string,
): TransportComparisonRecord {
  const mean = transportMean(data);
  return {
    label,
    url,
    run: data.run,
    durationPs: data.energy.at(-1)![0],
    parameters: structuredClone(data.parameters),
    sourceSha256: { ...data.sourceSha256 },
    values: mean.values,
    fits: mean.fits,
    failed: Object.values(data.analysis.checks).filter((passed) => !passed).length,
  };
}
/** Both records use the same physical position and temperature scales. */
export function transportComparisonScale(records: readonly TransportComparisonRecord[]) {
  const length = Math.max(...records.map((record) => record.parameters.box_lengths_A[2]));
  const temperatures = records.flatMap((record) =>
    [...record.values, ...record.fits.flat()].map((point) => point[1]),
  );
  const low = Math.floor(Math.min(...temperatures) / 100) * 100,
    high = Math.ceil(Math.max(...temperatures) / 100) * 100;
  return {
    length,
    low,
    high,
    x: (positionA: number) => 80 + (positionA / length) * 410,
    y: (kelvin: number) => 195 - ((kelvin - low) / (high - low || 1)) * 145,
  };
}
export function mountTransportComparison(host: HTMLElement) {
  const doc = host.ownerDocument,
    root = doc.createElement('details');
  root.id = 'transport-comparison';
  root.innerHTML =
    '<summary>Compare full profiles on common axes</summary><p>Keep one record. Select another record above. Compare their full averages on the same physical axes.</p><p><button id="transport-keep-profile" disabled>Keep the current full profile</button> <button id="transport-clear-profile" disabled>Clear the kept profile</button></p><p id="transport-comparison-status" role="status">Loading the current record. No comparison is shown.</p><div id="transport-comparison-result" hidden><p>Gold solid: kept record. Blue dashed: current record. Thin lines show the declared interior fits.</p><svg id="transport-comparison-profile" viewBox="0 0 520 250" role="img" aria-label="Full mean temperature profiles on common angstrom and kelvin axes"></svg><div id="transport-comparison-parameters" role="region" aria-label="Record conditions and source hashes. Scroll horizontally on narrow screens" tabindex="0"></div><p class="note">Positions use angstrom, not a fraction of each box. Different cell lengths remain different on screen.</p><p class="note">Similar curves do not establish independent samples, bulk conductivity, or a defect effect. Examine the declared checks for both records.</p></div>';
  host.append(root);
  const get = <T extends HTMLElement>(id: string) => root.querySelector<T>(`#${id}`)!;
  let current: TransportComparisonRecord | null = null,
    kept: TransportComparisonRecord | null = null;
  let state: 'loading' | 'failed' | 'ready' = 'loading';
  const keep = get<HTMLButtonElement>('transport-keep-profile'),
    clear = get<HTMLButtonElement>('transport-clear-profile');
  const result = get('transport-comparison-result'),
    status = get('transport-comparison-status');
  function draw() {
    keep.disabled = current === null;
    clear.disabled = kept === null;
    result.hidden = !current || !kept;
    if (!current) {
      const message =
        state === 'failed'
          ? 'The current record could not be loaded.'
          : 'Loading the current record.';
      status.textContent = `${message}${kept ? ` Kept: ${kept.label}.` : ''} No comparison is shown.`;
      return;
    }
    if (!kept) {
      status.textContent = `Current: ${current.label}. Keep this profile, then select another record.`;
      return;
    }
    status.textContent = `Kept: ${kept.label}. Current: ${current.label}. Both use their complete measurement average.`;
    const records = [kept, current],
      scale = transportComparisonScale(records);
    const path = (points: number[][]) =>
      points
        .map((point, i) => `${i ? 'L' : 'M'}${scale.x(point[0])},${scale.y(point[1])}`)
        .join(' ');
    get('transport-comparison-profile').innerHTML =
      `<title>Kept and current full mean profiles on common physical axes</title><path class="axis" d="M80 35V195H490"/>${records.map((record, i) => `<g class="${i ? 'transport-cold' : 'curve'}" fill="none" stroke="${i ? '#73b8c5' : '#e4b679'}" ${i ? 'stroke-dasharray="6 4"' : ''}><path d="${path(record.values)}" stroke-width="2"/>${record.fits.map((fit) => `<path d="${path(fit)}" stroke-width="1"/>`).join('')}</g>`).join('')}<text x="75" y="55" text-anchor="end">${scale.high} K</text><text x="75" y="195" text-anchor="end">${scale.low} K</text><text x="80" y="216">0</text><text x="490" y="216" text-anchor="end">${number(scale.length)}</text><text x="285" y="240" text-anchor="middle">Position / angstrom</text>`;
    const table = doc.createElement('table'),
      caption = doc.createElement('caption');
    caption.textContent = 'Record identity and comparison conditions';
    table.append(caption);
    const addRow = (label: string, values: string[], heading = false) => {
      const row = doc.createElement('tr'),
        key = doc.createElement('th');
      key.scope = 'row';
      key.textContent = label;
      row.append(key);
      for (const value of values) {
        const cell = doc.createElement(heading ? 'th' : 'td');
        if (heading) cell.setAttribute('scope', 'col');
        cell.textContent = value;
        row.append(cell);
      }
      table.append(row);
    };
    addRow(
      'Record',
      records.map((r, i) => `${i ? 'Current' : 'Kept'}: ${r.label}`),
      true,
    );
    const rows: [string, (r: TransportComparisonRecord) => string][] = [
      ['Run identity', (r) => r.run],
      ['Atoms', (r) => String(r.parameters.atoms)],
      ['Cell x × y × z / angstrom', (r) => r.parameters.box_lengths_A.map(number).join(' × ')],
      ['Measurement / ps', (r) => number(r.durationPs)],
      ['Time step / fs', (r) => number(r.parameters.timestep_fs)],
      [
        'Bath targets / K',
        (r) => `${1500 + r.parameters.half_difference} / ${1500 - r.parameters.half_difference}`,
      ],
      ['Bath width / angstrom', (r) => number(r.parameters.reservoir_width_A)],
      ['Bath damping / ps', (r) => number(r.parameters.reservoir_damping_ps)],
      [
        'Velocity / hot / cold seeds',
        (r) =>
          [
            r.parameters.random_seeds.velocity,
            r.parameters.random_seeds.hot,
            r.parameters.random_seeds.cold,
          ].join(' / '),
      ],
      ['Failed local checks', (r) => String(r.failed)],
    ];
    for (const [label, value] of rows) addRow(label, records.map(value));
    const parameters = get('transport-comparison-parameters');
    parameters.replaceChildren(table);
    for (const [i, record] of records.entries()) {
      const details = doc.createElement('details'),
        summary = doc.createElement('summary');
      summary.textContent = `${i ? 'Current' : 'Kept'} source record and hashes`;
      details.append(summary);
      const link = doc.createElement('a');
      link.href = record.url;
      link.download = '';
      link.textContent = `Download ${record.label}`;
      details.append(link);
      const list = doc.createElement('dl');
      for (const [name, hash] of Object.entries(record.sourceSha256)) {
        const key = doc.createElement('dt'),
          value = doc.createElement('dd'),
          code = doc.createElement('code');
        key.textContent = name;
        code.textContent = hash;
        value.append(code);
        list.append(key, value);
      }
      details.append(list);
      parameters.append(details);
    }
  }
  keep.addEventListener('click', () => {
    if (current) {
      kept = current;
      draw();
    }
  });
  clear.addEventListener('click', () => {
    kept = null;
    draw();
  });
  return {
    loading() {
      state = 'loading';
      current = null;
      draw();
    },
    ready(data: SicTransport, label: string, url: string) {
      state = 'ready';
      current = comparisonRecord(data, label, url);
      draw();
    },
    failed() {
      state = 'failed';
      current = null;
      draw();
    },
  };
}
