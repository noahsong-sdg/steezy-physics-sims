export interface SicTransport {
  kind: 'sic-transport-pilot-v1';
  run: string;
  parameters: {
    seed: number;
    random_seeds: { velocity: number; hot: number; cold: number };
    atoms: number;
    timestep_fs: number;
    box_lengths_A: number[];
    measurement: number;
    half_difference: number;
    reservoir_width_A: number;
    reservoir_damping_ps: number;
  };
  sourceSha256: Record<string, string>;
  energy: number[][];
  profiles: { endTimePs: number; values: number[][] }[];
  analysis: {
    checks: Record<string, boolean>;
    result: {
      mean_profile: number[][];
      conductivity_W_per_mK: number | null;
      power_imbalance_fraction: number | null;
      mean_hot_reservoir_temperature_K: number;
      mean_cold_reservoir_temperature_K: number;
      measured_reservoir_difference_K: number;
      reservoir_conductance_W_per_m2K: number | null;
      branches: {
        slope_K_per_A: number;
        r_squared: number;
        conductivity_W_per_mK: number | null;
      }[];
    };
    block_conductivities_W_per_mK: (number | null)[];
    relative_block_standard_error: number | null;
    relative_half_change: number | null;
    half_conductivities_W_per_mK: (number | null)[];
    half_estimates: {
      mean_profile: number[][];
      hot_reservoir_slope_eV_per_ps: number;
      cold_reservoir_slope_eV_per_ps: number;
      measured_reservoir_difference_K: number;
      conductivity_W_per_mK: number | null;
      branches: { slope_K_per_A: number }[];
    }[];
    block_reservoir_conductances_W_per_m2K: (number | null)[];
    block_reservoir_conductance_standard_error_W_per_m2K: number | null;
  };
}
const finite = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value);
const nullable = (value: unknown) => value === null || finite(value);
const rows = (value: unknown, width: number): value is number[][] =>
  Array.isArray(value) &&
  value.length > 0 &&
  value.every((row) => Array.isArray(row) && row.length === width && row.every(finite));
const checks = [
  'complete_energy_record',
  'complete_profiles',
  'profile_atom_count',
  'profile_bin_identity',
  'expected_atoms',
  'prepared_temperature',
  'prepared_pressure',
  'reservoir_power_balance',
  'heat_flow_direction',
  'energy_balance_drift',
  'opposite_temperature_slopes',
  'branch_agreement',
  'linear_profiles',
  'block_sampling',
  'half_stability',
];

export function readSicTransport(value: unknown): SicTransport {
  return readTransport(value, false);
}

export interface SicVacancyTransport extends SicTransport {
  parameters: SicTransport['parameters'] & {
    transverse: number;
    length: number;
    vacancy: {
      species: 'C';
      count: 1;
      original_lattice_sites: number;
      fraction_of_original_sites: number;
      removed_atom_id: number;
      initial_position_A: number[];
      selection: string;
      identity_basis: string;
    };
  };
}

/** Explicit defect entry point; the perfect-crystal reader remains separate. */
export function readSicVacancyTransport(value: unknown): SicVacancyTransport {
  const data = value as SicVacancyTransport,
    p = data?.parameters,
    v = p?.vacancy;
  if (
    !p ||
    !Number.isSafeInteger(p.transverse) ||
    p.transverse <= 0 ||
    !Number.isSafeInteger(p.length) ||
    p.length <= 0 ||
    !v ||
    v.species !== 'C' ||
    v.count !== 1 ||
    !Number.isSafeInteger(v.original_lattice_sites) ||
    v.original_lattice_sites !== 8 * p.transverse ** 2 * p.length ||
    p.atoms !== v.original_lattice_sites - 1 ||
    v.fraction_of_original_sites !== 1 / v.original_lattice_sites ||
    !Number.isSafeInteger(v.removed_atom_id) ||
    v.removed_atom_id < 1 ||
    v.removed_atom_id > v.original_lattice_sites ||
    !Array.isArray(v.initial_position_A) ||
    v.initial_position_A.length !== 3 ||
    !v.initial_position_A.every(finite) ||
    v.selection !== 'carbon nearest the first periodic heat-path midpoint' ||
    v.identity_basis !== 'initial perfect lattice before atom-ID compaction' ||
    !['vacancy-perfect-lattice.data', 'vacancy-initial.data'].every((key) =>
      /^[a-f0-9]{64}$/.test(data.sourceSha256?.[key] ?? ''),
    )
  )
    throw new Error('The vacancy transport record has an invalid carbon-site identity.');
  readTransport(value, true);
  return data;
}

function readTransport(value: unknown, allowVacancy: boolean): SicTransport {
  const data = value as SicTransport,
    p = data?.parameters,
    a = data?.analysis,
    r = a?.result;
  if (!allowVacancy && p && 'vacancy' in p && p.vacancy !== null)
    throw new Error('The perfect-crystal lesson cannot display a vacancy transport record.');
  if (
    !data ||
    data.kind !== 'sic-transport-pilot-v1' ||
    typeof data.run !== 'string' ||
    !p ||
    !Number.isInteger(p.seed) ||
    p.seed <= 0 ||
    !p.random_seeds ||
    ![p.random_seeds.velocity, p.random_seeds.hot, p.random_seeds.cold].every(
      (seed) => Number.isInteger(seed) && seed > 0,
    ) ||
    p.random_seeds.velocity !== p.seed ||
    !Number.isInteger(p.atoms) ||
    p.atoms <= 0 ||
    !finite(p.timestep_fs) ||
    p.timestep_fs <= 0 ||
    !finite(p.measurement) ||
    p.measurement <= 0 ||
    !finite(p.half_difference) ||
    p.half_difference <= 0 ||
    !Array.isArray(p.box_lengths_A) ||
    p.box_lengths_A.length !== 3 ||
    !p.box_lengths_A.every((x) => finite(x) && x > 0) ||
    !finite(p.reservoir_width_A) ||
    p.reservoir_width_A <= 0 ||
    p.reservoir_width_A > p.box_lengths_A[2] / 12 + 1e-12 ||
    !finite(p.reservoir_damping_ps) ||
    p.reservoir_damping_ps <= 0 ||
    !data.sourceSha256 ||
    !['energy.dat', 'temperature.profile', 'input.lmp', 'final.data'].every((key) =>
      /^[a-f0-9]{64}$/.test(data.sourceSha256[key] ?? ''),
    ) ||
    !rows(data.energy, 4) ||
    data.energy.length !== p.measurement / 1000 + 1 ||
    !data.energy.every((row, i) => Math.abs(row[0] - (i * 1000 * p.timestep_fs) / 1000) < 1e-9) ||
    !Array.isArray(data.profiles) ||
    data.profiles.length !== p.measurement / 10000 ||
    !data.profiles.every(
      (profile, i) =>
        profile &&
        finite(profile.endTimePs) &&
        Math.abs(profile.endTimePs - ((i + 1) * 10000 * p.timestep_fs) / 1000) < 1e-9 &&
        rows(profile.values, 2) &&
        profile.values.length === 24 &&
        profile.values.every(
          (row, j) =>
            row[0] > 0 &&
            row[0] < p.box_lengths_A[2] &&
            row[1] > 0 &&
            (j === 0 || row[0] > profile.values[j - 1][0]),
        ),
    ) ||
    !a ||
    !a.checks ||
    !checks.every((key) => typeof a.checks[key] === 'boolean') ||
    ![
      'complete_energy_record',
      'complete_profiles',
      'profile_atom_count',
      'profile_bin_identity',
      'expected_atoms',
    ].every((key) => a.checks[key] === true) ||
    !r ||
    !rows(r.mean_profile, 7) ||
    r.mean_profile.length !== 24 ||
    !nullable(r.conductivity_W_per_mK) ||
    !nullable(r.power_imbalance_fraction) ||
    !finite(r.mean_hot_reservoir_temperature_K) ||
    !finite(r.mean_cold_reservoir_temperature_K) ||
    !finite(r.measured_reservoir_difference_K) ||
    !nullable(r.reservoir_conductance_W_per_m2K) ||
    !Array.isArray(r.branches) ||
    r.branches.length !== 2 ||
    !r.branches.every(
      (b) =>
        b && finite(b.slope_K_per_A) && finite(b.r_squared) && nullable(b.conductivity_W_per_mK),
    ) ||
    !Array.isArray(a.block_conductivities_W_per_mK) ||
    a.block_conductivities_W_per_mK.length !== 4 ||
    !a.block_conductivities_W_per_mK.every(nullable) ||
    !Array.isArray(a.half_conductivities_W_per_mK) ||
    a.half_conductivities_W_per_mK.length !== 2 ||
    !a.half_conductivities_W_per_mK.every(nullable) ||
    !Array.isArray(a.half_estimates) ||
    a.half_estimates.length !== 2 ||
    !a.half_estimates.every(
      (half, i) =>
        half &&
        rows(half.mean_profile, 7) &&
        half.mean_profile.length === 24 &&
        finite(half.hot_reservoir_slope_eV_per_ps) &&
        finite(half.cold_reservoir_slope_eV_per_ps) &&
        finite(half.measured_reservoir_difference_K) &&
        nullable(half.conductivity_W_per_mK) &&
        half.conductivity_W_per_mK === a.half_conductivities_W_per_mK[i] &&
        Array.isArray(half.branches) &&
        half.branches.length === 2 &&
        half.branches.every((b) => b && finite(b.slope_K_per_A)),
    ) ||
    !Array.isArray(a.block_reservoir_conductances_W_per_m2K) ||
    a.block_reservoir_conductances_W_per_m2K.length !== 4 ||
    !a.block_reservoir_conductances_W_per_m2K.every(nullable) ||
    !nullable(a.block_reservoir_conductance_standard_error_W_per_m2K) ||
    !nullable(a.relative_block_standard_error) ||
    !nullable(a.relative_half_change)
  )
    throw new Error('The transport record is incomplete or invalid.');
  return data;
}

/** Only the declared bulk bins contribute to each fitted branch. */
export function transportMean(data: SicTransport) {
  const values = data.analysis.result.mean_profile.map((row) => [
    row[1] * data.parameters.box_lengths_A[2],
    row[3],
  ]);
  const fits = data.analysis.result.branches.map((branch, i) => {
    const points = values.slice(i === 0 ? 3 : 15, i === 0 ? 11 : 23);
    const mean = points.reduce(
      (sum, p) => [sum[0] + p[0] / points.length, sum[1] + p[1] / points.length],
      [0, 0],
    );
    return [points[0][0], points.at(-1)![0]].map((z) => [
      z,
      mean[1] + branch.slope_K_per_A * (z - mean[0]),
    ]);
  });
  return { values, fits };
}

/** Refit the same full record; keep the declared estimator and screens unchanged. */
export function transportFitRegion(data: SicTransport, trim: 0 | 1 | 2) {
  const regress = (points: number[][]) => {
    const mx = points.reduce((s, p) => s + p[0], 0) / points.length,
      my = points.reduce((s, p) => s + p[1], 0) / points.length;
    const slope =
      points.reduce((s, p) => s + (p[0] - mx) * (p[1] - my), 0) /
      points.reduce((s, p) => s + (p[0] - mx) ** 2, 0);
    const intercept = my - slope * mx,
      variation = points.reduce((s, p) => s + (p[1] - my) ** 2, 0);
    const r2 =
      variation > 0
        ? 1 - points.reduce((s, p) => s + (p[1] - slope * p[0] - intercept) ** 2, 0) / variation
        : 0;
    return { slope, intercept, r2 };
  };
  const power =
    (Math.abs(regress(data.energy.map((r) => [r[0], r[1]])).slope) +
      Math.abs(regress(data.energy.map((r) => [r[0], r[2]])).slope)) /
    2;
  const flux = power / (2 * data.parameters.box_lengths_A[0] * data.parameters.box_lengths_A[1]);
  const values = transportMean(data).values;
  const branches = [3, 15].map((start) => {
    const points = values.slice(start + trim, start + 8 - trim),
      fit = regress(points);
    return {
      ...fit,
      points,
      line: [points[0][0], points.at(-1)![0]].map((z) => [z, fit.slope * z + fit.intercept]),
      conductivity: Math.abs(fit.slope) > 1e-12 ? (flux * 1602.176634) / Math.abs(fit.slope) : null,
    };
  });
  const a = branches[0].conductivity,
    b = branches[1].conductivity;
  const mean = a === null || b === null ? null : (a + b) / 2,
    original = data.analysis.result.conductivity_W_per_mK;
  return {
    values,
    branches,
    mean,
    relativeChange: mean !== null && original !== null && original > 0 ? mean / original - 1 : null,
  };
}
