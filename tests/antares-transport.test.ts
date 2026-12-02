import { test } from 'node:test';
import { transportFitRegion } from '../src/antares-transport.js';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { readSicTransport, transportMean } from '../src/antares-transport.js';

const record = () =>
  JSON.parse(
    readFileSync(new URL('../web-assets/data/antares-sic-transport.json', import.meta.url), 'utf8'),
  ) as unknown;
test('the perfect-crystal lesson rejects records with an explicit vacancy', () => {
  const data = record() as { parameters: Record<string, unknown> };
  data.parameters.vacancy = { species: 'C', count: 1, original_lattice_sites: 864 };
  assert.throws(() => readSicTransport(data), /perfect-crystal lesson/);
  data.parameters.vacancy = null;
  assert.equal(readSicTransport(data).parameters.atoms, 864);
});
test('the transport record retains its failed screens and full measurement duration', () => {
  const data = readSicTransport(record());
  assert.equal(data.parameters.atoms, 864);
  assert.equal(data.profiles.length, 40);
  assert.equal(data.energy.length, 401);
  assert.ok(Math.abs(data.profiles.at(-1)!.endTimePs - 30) < 1e-12);
  assert.equal(data.analysis.checks.reservoir_power_balance, true);
  assert.equal(data.parameters.reservoir_damping_ps, 0.1);
  for (const check of ['branch_agreement', 'linear_profiles', 'block_sampling', 'half_stability'])
    assert.equal(data.analysis.checks[check], false);
  assert.ok(Math.abs(data.analysis.result.conductivity_W_per_mK! - 4.562496014303128) < 1e-10);
});
test('profile fits preserve the declared excluded bins and reported slopes', () => {
  const data = readSicTransport(record()),
    mean = transportMean(data);
  for (const [i, start, end] of [
    [0, 3, 10],
    [1, 15, 22],
  ]) {
    const fit = mean.fits[i];
    assert.equal(fit[0][0], mean.values[start][0]);
    assert.equal(fit[1][0], mean.values[end][0]);
    assert.ok(
      Math.abs(
        (fit[1][1] - fit[0][1]) / (fit[1][0] - fit[0][0]) -
          data.analysis.result.branches[i].slope_K_per_A,
      ) < 1e-10,
    );
  }
});
test('both completed cells retain measured bath conductance and distinct failed screens', () => {
  const short = readSicTransport(record());
  const long = readSicTransport(
    JSON.parse(
      readFileSync(
        new URL('../web-assets/data/antares-sic-transport-l24.json', import.meta.url),
        'utf8',
      ),
    ),
  );
  assert.equal(long.parameters.atoms, 1728);
  assert.equal(long.analysis.checks.linear_profiles, true);
  assert.equal(long.analysis.checks.branch_agreement, false);
  assert.equal(long.analysis.checks.block_sampling, false);
  assert.equal(long.profiles.length, short.profiles.length);
  assert.equal(long.parameters.measurement, short.parameters.measurement);
  for (const data of [short, long]) {
    const result = data.analysis.result;
    assert.ok(
      Math.abs(
        result.measured_reservoir_difference_K -
          (result.mean_hot_reservoir_temperature_K - result.mean_cold_reservoir_temperature_K),
      ) < 1e-10,
    );
    assert.equal(data.analysis.block_reservoir_conductances_W_per_m2K.length, 4);
    assert.ok(result.reservoir_conductance_W_per_m2K! > 1e9);
    assert.ok(
      Math.abs(data.parameters.reservoir_width_A - data.parameters.box_lengths_A[2] / 12) < 1e-12,
    );
  }
});
test('truncated data, missing scientific screens, and nonfinite values cannot reach the lesson', () => {
  const truncated = readSicTransport(record());
  truncated.energy.pop();
  assert.throws(() => readSicTransport(truncated), /incomplete or invalid/);
  const missing = readSicTransport(record());
  delete missing.analysis.checks.branch_agreement;
  assert.throws(() => readSicTransport(missing), /incomplete or invalid/);
  const invalid = readSicTransport(record());
  invalid.profiles[0].values[0][1] = NaN;
  assert.throws(() => readSicTransport(invalid), /incomplete or invalid/);
  const stale = record() as { analysis: { result: Record<string, unknown> } };
  delete stale.analysis.result.reservoir_conductance_W_per_m2K;
  assert.throws(() => readSicTransport(stale), /incomplete or invalid/);
  const width = readSicTransport(record());
  width.parameters.reservoir_width_A = width.parameters.box_lengths_A[2];
  assert.throws(() => readSicTransport(width), /incomplete or invalid/);
  const damping = record() as { parameters: Record<string, unknown> };
  delete damping.parameters.reservoir_damping_ps;
  assert.throws(() => readSicTransport(damping), /incomplete or invalid/);
  const invalidDamping = readSicTransport(record());
  invalidDamping.parameters.reservoir_damping_ps = 0;
  assert.throws(() => readSicTransport(invalidDamping), /incomplete or invalid/);
  const seeds = record() as { parameters: Record<string, unknown> };
  delete seeds.parameters.random_seeds;
  assert.throws(() => readSicTransport(seeds), /incomplete or invalid/);
  const wrongSeed = readSicTransport(record());
  wrongSeed.parameters.random_seeds.velocity += 1;
  assert.throws(() => readSicTransport(wrongSeed), /incomplete or invalid/);
  const halves = readSicTransport(record());
  halves.analysis.half_conductivities_W_per_mK.pop();
  assert.throws(() => readSicTransport(halves), /incomplete or invalid/);
});
test('the longer record retains the original trajectory prefix and its remaining failed screen', () => {
  const short = readSicTransport(record());
  const long = readSicTransport(
    JSON.parse(
      readFileSync(
        new URL('../web-assets/data/antares-sic-transport-l12-long.json', import.meta.url),
        'utf8',
      ),
    ),
  );
  assert.equal(long.energy.length, 1601);
  assert.equal(long.profiles.length, 160);
  assert.ok(Math.abs(long.energy.at(-1)![0] - 120) < 1e-12);
  assert.ok(Math.abs(long.profiles.at(-1)!.endTimePs - 120) < 1e-12);
  assert.deepEqual(long.energy.slice(0, 401), short.energy);
  assert.deepEqual(long.profiles.slice(0, 40), short.profiles);
  assert.deepEqual(long.parameters.box_lengths_A, short.parameters.box_lengths_A);
  assert.deepEqual(
    Object.entries(long.analysis.checks)
      .filter(([, passed]) => !passed)
      .map(([key]) => key),
    ['half_stability'],
  );
  assert.ok(long.analysis.relative_half_change! > 0.2);
});

test('fourfold extension retains its full 120 ps prefix and unchanged local screens', () => {
  const load = (name: string) =>
    readSicTransport(
      JSON.parse(readFileSync(new URL(`../web-assets/data/${name}`, import.meta.url), 'utf8')),
    );
  const prior = load('antares-sic-transport-l12-long.json'),
    extended = load('antares-sic-transport-l12-480ps.json');
  assert.equal(extended.energy.length, 6401);
  assert.equal(extended.profiles.length, 640);
  assert.ok(Math.abs(extended.profiles.at(-1)!.endTimePs - 480) < 1e-12);
  assert.deepEqual(extended.energy.slice(0, 1601), prior.energy);
  assert.deepEqual(extended.profiles.slice(0, 160), prior.profiles);
  assert.deepEqual(extended.parameters.box_lengths_A, prior.parameters.box_lengths_A);
  assert.deepEqual(extended.parameters.random_seeds, prior.parameters.random_seeds);
  assert.equal(Object.keys(extended.analysis.checks).length, 15);
  assert.ok(Object.values(extended.analysis.checks).every(Boolean));
  assert.ok(Math.abs(extended.analysis.result.conductivity_W_per_mK! - 4.151208355686171) < 1e-10);
  assert.equal(prior.analysis.checks.half_stability, false);
});

test('completed width and length controls retain their actual geometry and failed screens', () => {
  const load = (name: string) =>
    readSicTransport(
      JSON.parse(readFileSync(new URL(`../web-assets/data/${name}`, import.meta.url), 'utf8')),
    );
  const original = load('antares-sic-transport-l24.json'),
    width = load('antares-sic-transport-l24-fixed-width.json'),
    length = load('antares-sic-transport-l48.json');
  assert.deepEqual(width.parameters.box_lengths_A, original.parameters.box_lengths_A);
  assert.ok(Math.abs(width.parameters.reservoir_width_A - 4.424484495483921) < 1e-12);
  assert.ok(
    Math.abs(original.parameters.reservoir_width_A / width.parameters.reservoir_width_A - 2) <
      0.001,
  );
  assert.deepEqual(
    Object.entries(width.analysis.checks)
      .filter(([, v]) => !v)
      .map(([k]) => k),
    ['branch_agreement'],
  );
  assert.ok(Math.abs(width.analysis.result.conductivity_W_per_mK! - 3.498853834312195) < 1e-10);
  assert.equal(length.parameters.atoms, 3456);
  assert.ok(
    Math.abs(length.parameters.reservoir_width_A - length.parameters.box_lengths_A[2] / 12) < 1e-12,
  );
  assert.deepEqual(
    Object.entries(length.analysis.checks)
      .filter(([, v]) => !v)
      .map(([k]) => k),
    ['reservoir_power_balance', 'block_sampling'],
  );
  assert.ok(length.analysis.result.power_imbalance_fraction! > 0.1);
  for (const data of [width, length]) {
    assert.equal(data.energy.length, 401);
    assert.equal(data.profiles.length, 40);
    assert.ok(Math.abs(data.energy.at(-1)![0] - 30) < 1e-12);
  }
});

test('second seed preserves its failed screens and exposes the shared bath seed', () => {
  const load = (file: string) =>
    readSicTransport(
      JSON.parse(readFileSync(new URL(`../web-assets/data/${file}`, import.meta.url), 'utf8')),
    );
  const first = load('antares-sic-transport-l12-long.json'),
    second = load('antares-sic-transport-l12-seed829174.json');
  assert.deepEqual(first.parameters.random_seeds, { velocity: 829173, hot: 829174, cold: 829175 });
  assert.deepEqual(second.parameters.random_seeds, { velocity: 829174, hot: 829175, cold: 829176 });
  assert.equal(first.parameters.random_seeds.cold, second.parameters.random_seeds.hot);
  assert.notDeepEqual(first.parameters.box_lengths_A, second.parameters.box_lengths_A);
  assert.equal(second.energy.length, 1601);
  assert.equal(second.profiles.length, 160);
  assert.ok(Math.abs(second.energy.at(-1)![0] - 120) < 1e-12);
  assert.deepEqual(
    Object.entries(second.analysis.checks)
      .filter(([, v]) => !v)
      .map(([k]) => k),
    ['branch_agreement', 'linear_profiles', 'block_sampling', 'half_stability'],
  );
  assert.ok(
    Math.abs(second.analysis.block_conductivities_W_per_mK[3]! - 81.69949379719652) < 1e-10,
  );
  assert.ok(second.analysis.relative_half_change! > 0.6);
});

test('half-record inputs require complete finite data consistent with the displayed conductivity', () => {
  const data = readSicTransport(record());
  assert.equal(data.analysis.half_estimates.length, 2);
  for (const [i, half] of data.analysis.half_estimates.entries()) {
    assert.equal(half.conductivity_W_per_mK, data.analysis.half_conductivities_W_per_mK[i]);
    assert.ok(half.hot_reservoir_slope_eV_per_ps < 0 && half.cold_reservoir_slope_eV_per_ps > 0);
  }
  const stale = record() as { analysis: Record<string, unknown> };
  delete stale.analysis.half_estimates;
  assert.throws(() => readSicTransport(stale), /incomplete or invalid/);
  for (const mutate of [
    (v: typeof data) => {
      v.analysis.half_estimates.pop();
    },
    (v: typeof data) => {
      v.analysis.half_estimates[0].hot_reservoir_slope_eV_per_ps = NaN;
    },
    (v: typeof data) => {
      v.analysis.half_estimates[0].branches.pop();
    },
    (v: typeof data) => {
      v.analysis.half_estimates[0].mean_profile.pop();
    },
    (v: typeof data) => {
      v.analysis.half_estimates[0].mean_profile[0][3] = NaN;
    },
    (v: typeof data) => {
      v.analysis.half_estimates[0].conductivity_W_per_mK = 999;
    },
  ]) {
    const invalid = readSicTransport(record());
    mutate(invalid);
    assert.throws(() => readSicTransport(invalid), /incomplete or invalid/);
  }
});

test('completed damping control retains matched preparation parameters and both failed screens', () => {
  const load = (file: string) =>
    readSicTransport(
      JSON.parse(readFileSync(new URL(`../web-assets/data/${file}`, import.meta.url), 'utf8')),
    );
  const original = load('antares-sic-transport-l12-long.json'),
    control = load('antares-sic-transport-l12-damping02.json');
  assert.deepEqual(control.parameters.box_lengths_A, original.parameters.box_lengths_A);
  assert.deepEqual(control.parameters.random_seeds, original.parameters.random_seeds);
  assert.equal(control.parameters.reservoir_damping_ps, 0.2);
  assert.equal(control.parameters.measurement, original.parameters.measurement);
  assert.equal(control.profiles.length, 160);
  assert.equal(control.energy.length, 1601);
  assert.deepEqual(
    Object.entries(control.analysis.checks)
      .filter(([, v]) => !v)
      .map(([k]) => k),
    ['block_sampling', 'half_stability'],
  );
  assert.ok(Math.abs(control.analysis.result.conductivity_W_per_mK! - 5.31060144782982) < 1e-10);
  assert.ok(control.analysis.relative_block_standard_error! > 0.72);
  assert.ok(control.analysis.block_conductivities_W_per_mK[2]! > 20);
});

test('disjoint-seed repeat preserves its three failed screens and distinct seed identifiers', () => {
  const data = readSicTransport(
    JSON.parse(
      readFileSync(
        new URL('../web-assets/data/antares-sic-transport-l12-seed929173.json', import.meta.url),
        'utf8',
      ),
    ),
  );
  assert.deepEqual(data.parameters.random_seeds, { velocity: 929173, hot: 929174, cold: 929175 });
  assert.equal(data.energy.length, 1601);
  assert.equal(data.profiles.length, 160);
  assert.deepEqual(
    Object.entries(data.analysis.checks)
      .filter(([, v]) => !v)
      .map(([k]) => k),
    ['branch_agreement', 'linear_profiles', 'block_sampling'],
  );
  assert.equal(data.analysis.checks.half_stability, true);
  assert.ok(Math.abs(data.analysis.result.conductivity_W_per_mK! - 5.361970235230924) < 1e-10);
  assert.ok(data.analysis.relative_block_standard_error! > 0.22);
  assert.ok(data.analysis.result.branches[1].r_squared < 0.8);
});

test('fixed-width L48 retains failed sampling and matches the L12 physical bath width', () => {
  const data = readSicTransport(
    JSON.parse(
      readFileSync(
        new URL('../web-assets/data/antares-sic-transport-l48-fixed-width.json', import.meta.url),
        'utf8',
      ),
    ),
  );
  const short = readSicTransport(record());
  assert.equal(data.parameters.atoms, 3456);
  assert.equal(data.energy.length, 401);
  assert.equal(data.profiles.length, 40);
  assert.ok(
    Math.abs(data.parameters.reservoir_width_A - short.parameters.reservoir_width_A) < 1e-12,
  );
  assert.deepEqual(
    Object.entries(data.analysis.checks)
      .filter(([, v]) => !v)
      .map(([k]) => k),
    ['block_sampling', 'half_stability'],
  );
  assert.ok(Math.abs(data.analysis.result.conductivity_W_per_mK! - 4.81719620534184) < 1e-10);
  assert.ok(data.analysis.relative_half_change! > 0.2);
  assert.ok(data.analysis.relative_block_standard_error! > 0.25);
});

test('smaller applied temperature difference preserves its failed checks and measured bath response', () => {
  const data = readSicTransport(
    JSON.parse(
      readFileSync(
        new URL('../web-assets/data/antares-sic-transport-l12-delta100.json', import.meta.url),
        'utf8',
      ),
    ),
  );
  assert.equal(data.parameters.half_difference, 50);
  assert.equal(data.energy.length, 1601);
  assert.equal(data.profiles.length, 160);
  assert.deepEqual(
    Object.entries(data.analysis.checks)
      .filter(([, v]) => !v)
      .map(([k]) => k),
    ['branch_agreement', 'linear_profiles', 'block_sampling', 'half_stability'],
  );
  assert.ok(
    Math.abs(data.analysis.result.measured_reservoir_difference_K - 67.09981849234896) < 1e-9,
  );
  assert.ok(Math.abs(data.analysis.result.conductivity_W_per_mK! - 5.52610102325181) < 1e-10);
  assert.ok(data.analysis.relative_half_change! > 0.73);
});

test('wider transverse record passes unchanged local screens without altering the original failures', () => {
  const data = readSicTransport(
    JSON.parse(
      readFileSync(
        new URL('../web-assets/data/antares-sic-transport-t4-l12.json', import.meta.url),
        'utf8',
      ),
    ),
  );
  assert.equal(data.parameters.atoms, 1536);
  assert.equal(data.profiles.length, 160);
  assert.equal(data.energy.length, 1601);
  assert.equal(Object.keys(data.analysis.checks).length, 15);
  assert.ok(Object.values(data.analysis.checks).every(Boolean));
  assert.ok(Math.abs(data.analysis.result.conductivity_W_per_mK! - 3.937134938039595) < 1e-10);
  assert.ok(data.parameters.box_lengths_A[0] > 17);
  assert.ok(data.analysis.relative_half_change! < 0.2);
  assert.ok(data.analysis.relative_block_standard_error! < 0.15);
  const original = readSicTransport(record());
  assert.equal(original.parameters.atoms, 864);
  assert.equal(original.analysis.checks.block_sampling, false);
});

test('wider-cell repeat retains its complete record and disjoint executed seed block', () => {
  const data = readSicTransport(
    JSON.parse(
      readFileSync(
        new URL('../web-assets/data/antares-sic-transport-t4-l12-seed929173.json', import.meta.url),
        'utf8',
      ),
    ),
  );
  assert.equal(data.parameters.atoms, 1536);
  assert.equal(data.profiles.length, 160);
  assert.equal(data.energy.length, 1601);
  assert.deepEqual(data.parameters.random_seeds, { velocity: 929173, hot: 929174, cold: 929175 });
  assert.equal(Object.keys(data.analysis.checks).length, 15);
  assert.ok(Object.values(data.analysis.checks).every(Boolean));
  assert.ok(Math.abs(data.analysis.result.conductivity_W_per_mK! - 4.267143988552451) < 1e-10);
  assert.deepEqual(
    data.analysis.half_conductivities_W_per_mK,
    [4.095458011819692, 4.597412249652767],
  );
  assert.equal(readSicTransport(record()).analysis.checks.block_sampling, false);
});

test('five-cell width control preserves local checks and the declared width comparison', () => {
  const load = (name: string) =>
    readSicTransport(
      JSON.parse(readFileSync(new URL(`../web-assets/data/${name}`, import.meta.url), 'utf8')),
    );
  const four = load('antares-sic-transport-t4-l12.json'),
    five = load('antares-sic-transport-t5-l12.json');
  assert.equal(five.parameters.atoms, 2400);
  assert.equal(five.energy.length, 1601);
  assert.equal(five.profiles.length, 160);
  assert.equal(Object.keys(five.analysis.checks).length, 15);
  assert.ok(Object.values(five.analysis.checks).every(Boolean));
  const a = four.analysis.result.conductivity_W_per_mK!,
    b = five.analysis.result.conductivity_W_per_mK!;
  assert.ok(Math.abs(b - 3.8556475636363254) < 1e-10);
  assert.ok(Math.abs(Math.abs(a - b) / ((a + b) / 2) - 0.020913550297533556) < 1e-12);
  assert.ok(five.parameters.box_lengths_A[0] > 22);
  assert.equal(readSicTransport(record()).analysis.checks.block_sampling, false);
});

test('complete 480 ps bath controls retain failed local checks despite small mean differences', () => {
  const load = (suffix: string) =>
    readSicTransport(
      JSON.parse(
        readFileSync(
          new URL(`../web-assets/data/antares-sic-transport-l12-${suffix}.json`, import.meta.url),
          'utf8',
        ),
      ),
    );
  const reference = load('480ps');
  for (const [suffix, failed] of [
    ['damping02-480ps', ['half_stability']],
    ['delta100-480ps', ['block_sampling', 'half_stability']],
  ] as const) {
    const control = load(suffix);
    assert.equal(control.profiles.length, 640);
    assert.equal(control.energy.length, 6401);
    assert.ok(Math.abs(control.profiles.at(-1)!.endTimePs - 480) < 1e-10);
    assert.deepEqual(control.parameters.box_lengths_A, reference.parameters.box_lengths_A);
    assert.deepEqual(
      Object.entries(control.analysis.checks)
        .filter(([, value]) => !value)
        .map(([key]) => key),
      failed,
    );
    const k = control.analysis.result.conductivity_W_per_mK!,
      r = reference.analysis.result.conductivity_W_per_mK!;
    assert.ok(Math.abs(k - r) / ((k + r) / 2) < 0.1);
  }
});

test('complete L24 extension retains its failed shorter prefix and passes local screens', () => {
  const load = (name: string) =>
    readSicTransport(
      JSON.parse(readFileSync(new URL(`../web-assets/data/${name}`, import.meta.url), 'utf8')),
    );
  const short = load('antares-sic-transport-l24-fixed-width.json'),
    long = load('antares-sic-transport-l24-fixed-width-480ps.json');
  assert.equal(long.parameters.atoms, 1728);
  assert.equal(long.energy.length, 6401);
  assert.equal(long.profiles.length, 640);
  assert.deepEqual(long.energy.slice(0, short.energy.length), short.energy);
  assert.deepEqual(long.profiles.slice(0, short.profiles.length), short.profiles);
  assert.deepEqual(long.parameters.box_lengths_A, short.parameters.box_lengths_A);
  assert.equal(Object.keys(long.analysis.checks).length, 15);
  assert.ok(Object.values(long.analysis.checks).every(Boolean));
  assert.equal(short.analysis.checks.branch_agreement, false);
  assert.ok(Math.abs(long.analysis.result.conductivity_W_per_mK! - 5.226134248983802) < 1e-10);
});

test('complete L48 extension preserves its shorter prefix and passes local screens', () => {
  const load = (name: string) =>
    readSicTransport(
      JSON.parse(readFileSync(new URL(`../web-assets/data/${name}`, import.meta.url), 'utf8')),
    );
  const short = load('antares-sic-transport-l48-fixed-width.json'),
    long = load('antares-sic-transport-l48-fixed-width-480ps.json');
  assert.equal(long.parameters.atoms, 3456);
  assert.equal(long.energy.length, 6401);
  assert.equal(long.profiles.length, 640);
  assert.deepEqual(long.energy.slice(0, short.energy.length), short.energy);
  assert.deepEqual(long.profiles.slice(0, short.profiles.length), short.profiles);
  assert.deepEqual(long.parameters.box_lengths_A, short.parameters.box_lengths_A);
  assert.equal(Object.keys(long.analysis.checks).length, 15);
  assert.ok(Object.values(long.analysis.checks).every(Boolean));
  assert.equal(short.analysis.checks.block_sampling, false);
  assert.equal(short.analysis.checks.half_stability, false);
  assert.ok(Math.abs(long.analysis.result.conductivity_W_per_mK! - 6.504640051696837) < 1e-10);
});

test('interactive fit regions match the independent Python diagnostic without changing screens', () => {
  for (const [name, expected] of [
    [
      'antares-sic-transport-l12-480ps.json',
      [4.151208355686171, 4.006685266778475, 3.8176908757023282],
    ],
    [
      'antares-sic-transport-l24-fixed-width-480ps.json',
      [5.226134248983802, 5.1057780402968245, 4.579405056783369],
    ],
    [
      'antares-sic-transport-l48-fixed-width-480ps.json',
      [6.504640051696837, 6.718979718609004, 6.4133598749393075],
    ],
  ] as const) {
    const data = readSicTransport(
        JSON.parse(readFileSync(new URL(`../web-assets/data/${name}`, import.meta.url), 'utf8')),
      ),
      before = JSON.stringify(data);
    for (const trim of [0, 1, 2] as const) {
      const fit = transportFitRegion(data, trim);
      assert.ok(Math.abs(fit.mean! - expected[trim]) < 1e-9);
      assert.equal(fit.branches[0].points.length, 8 - 2 * trim);
      assert.equal(fit.branches[1].points.length, 8 - 2 * trim);
      assert.ok(fit.branches[0].slope < 0 && fit.branches[1].slope > 0);
    }
    assert.equal(JSON.stringify(data), before);
  }
});

test('the completed disjoint-seed extension retains its failed shorter prefix', () => {
  const load = (name: string) =>
    readSicTransport(
      JSON.parse(readFileSync(new URL(`../web-assets/data/${name}`, import.meta.url), 'utf8')),
    );
  const short = load('antares-sic-transport-l12-seed929173.json');
  const long = load('antares-sic-transport-l12-480ps-seed929173.json');
  assert.equal(long.energy.length, 6401);
  assert.equal(long.profiles.length, 640);
  assert.deepEqual(long.energy.slice(0, 1601), short.energy);
  assert.deepEqual(long.profiles.slice(0, 160), short.profiles);
  assert.deepEqual(long.parameters.random_seeds, { velocity: 929173, hot: 929174, cold: 929175 });
  assert.equal(Object.keys(long.analysis.checks).length, 15);
  assert.ok(Object.values(long.analysis.checks).every(Boolean));
  assert.equal(short.analysis.checks.block_sampling, false);
  assert.equal(short.analysis.checks.linear_profiles, false);
  assert.ok(Math.abs(long.analysis.result.conductivity_W_per_mK! - 4.180746267196895) < 1e-10);
  const reference = load('antares-sic-transport-l12-480ps.json');
  const a = reference.analysis.result.conductivity_W_per_mK!,
    b = long.analysis.result.conductivity_W_per_mK!;
  assert.ok(Math.abs(Math.abs(a - b) / ((a + b) / 2) - 0.007090271814395287) < 1e-12);
});
