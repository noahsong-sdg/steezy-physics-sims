import { fields, type Vec, type RunConfig, type SpeciesResult, type simulate } from './physics.js';
import type { GaussianCentrifugeResult } from './gaussian-centrifuge.js';
import type { MagneticCentrifugeProfile } from './magnetic-centrifuge.js';
import type { EquilibriumConfig, solveEquilibrium } from './equilibrium-model.js';
import type { DoublewellConfig, simulateDoublewell } from './doublewell-dynamics.js';
import type { GeometryConfig, GeometryResult } from './geometries.js';
import type { TransportConfig, TransportResult } from './transport.js';
import {
  backingCellEdge,
  type CoupledTargetConfig,
  type simulateCoupledTarget,
} from './coupled-target.js';
import type { FusionBeamConfig } from './fusion-reactor.js';
type OrbitResult = ReturnType<typeof simulate>;
type EquilibriumResult = ReturnType<typeof solveEquilibrium>;
type DoublewellResult = ReturnType<typeof simulateDoublewell>;
type TargetResult = ReturnType<typeof simulateCoupledTarget>;
type Population = Pick<SpeciesResult, 'injected' | 'wall' | 'end' | 'source'> & {
  remaining?: number;
  active?: number;
};
import { quarticFields, quarticPotential } from './doublewell-orbits.js';

/** Renderer contract: all positions are solver SI [x,y,z], with axial z in [0,L].
 * Scene rotations belong to the geometry transform, never to these data. */
export interface SurfaceField {
  id: string;
  label: string;
  unit: string;
  coordinate: 'radius' | 'depth';
  measure: 'point' | 'cell-average';
  region: 'plasma' | 'film' | 'backing';
  positionsM: number[];
  values: number[];
  boundsM?: number[];
  domain: [number, number];
  speciesIndex?: number;
  scope: string;
}
export interface SurfaceImpact {
  speciesIndex: number;
  destination: 'wall' | 'end' | 'source';
  timeS: number;
  injected: number;
  positionM?: Vec;
  radiusM?: number;
  kineticEV?: number;
  hamiltonianJ?: number;
  scope: 'positioned-event' | 'radial-event-only';
}
export interface SurfaceSnapshot {
  model: string;
  timeS: number | null;
  domain: {
    kind: 'cylinder' | 'target' | 'reference';
    radiusM?: number;
    lengthM?: number;
    filmThicknessM?: number;
    backingThicknessM?: number;
    beamAreaM2?: number;
  };
  fields: SurfaceField[];
  tracks: { speciesIndex: number; positionsM: Vec[]; scope: string }[];
  impacts: SurfaceImpact[];
  counts: {
    speciesIndex: number;
    injected: number;
    wall: number;
    end: number;
    source: number;
    remaining: number;
  }[];
  scalars: { id: string; label?: string; value: number; unit: string; scope: string }[];
  unsupported: string[];
}
export type SurfaceState =
  | { status: 'ready'; snapshot: SurfaceSnapshot }
  | { status: 'pending' | 'invalid'; reason: string };
/** Accepted settings must come from the completed request, not the current UI.
 * Some reduced solvers do not echo their configuration; this provenance is required. */
export interface SurfaceRequest {
  model: string;
  settings: unknown;
  result: unknown;
  acceptedModel: string;
  acceptedSettings: unknown;
  pending?: boolean;
  selectedState?: unknown;
  source?: unknown;
  acceptedSource?: unknown;
}

function requireValue(condition: unknown, message: string): asserts condition {
  if (!condition) throw new RangeError(message);
}
function key(value: unknown): string {
  if (value === null) return 'null';
  if (Array.isArray(value)) return '[' + value.map(key).join(',') + ']';
  if (typeof value === 'object') {
    const record = value as Record<string, unknown>;
    return (
      '{' +
      Object.keys(record)
        .filter((k) => record[k] !== undefined)
        .sort()
        .map((k) => JSON.stringify(k) + ':' + key(record[k]))
        .join(',') +
      '}'
    );
  }
  requireValue(typeof value !== 'number' || Number.isFinite(value), 'Nonfinite accepted input.');
  requireValue(value !== undefined, 'Missing accepted input.');
  return JSON.stringify(value);
}
const finite = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x);
const positive = (x: unknown): x is number => finite(x) && x > 0;
const count = (x: unknown): x is number => Number.isSafeInteger(x) && Number(x) >= 0;
function vector(p: unknown): p is Vec {
  return Array.isArray(p) && p.length === 3 && p.every(finite);
}
function close(a: number, b: number, scale = 1) {
  return Math.abs(a - b) <= 1e-9 * Math.max(scale, Math.abs(a), Math.abs(b));
}
function field(
  s: SurfaceSnapshot,
  input: Omit<SurfaceField, 'domain'>,
  fixedDomain?: [number, number],
) {
  const { positionsM: x, values: y, boundsM: b } = input;
  requireValue(
    x.length > 0 && x.length === y.length && x.every(finite) && y.every(finite),
    'Missing or nonfinite field samples.',
  );
  requireValue(
    x.every((v, i) => i === 0 || v > x[i - 1]),
    'Field coordinates must increase.',
  );
  if (input.measure === 'cell-average')
    requireValue(
      b &&
        b.length === x.length + 1 &&
        b.every(finite) &&
        b.every((v, i) => i === 0 || v > b[i - 1]) &&
        x.every((v, i) => v > b[i] && v < b[i + 1]),
      'Invalid cell boundaries.',
    );
  const domain: [number, number] = fixedDomain ?? [Math.min(...y), Math.max(...y)];
  requireValue(
    y.every((v) => v >= domain[0] && v <= domain[1]),
    'Field values outside their declared domain.',
  );
  s.fields.push({ ...input, domain });
}
function cylinder(s: SurfaceSnapshot, c: { radius: number; length?: number }) {
  requireValue(positive(c?.radius), 'Missing physical cylinder radius.');
  s.domain = { kind: 'cylinder', radiusM: c.radius };
  if (c.length !== undefined) {
    requireValue(positive(c.length), 'Invalid physical cylinder length.');
    s.domain.lengthM = c.length;
  }
}
function counts(s: SurfaceSnapshot, species: Population[], remaining: 'active' | 'remaining') {
  requireValue(Array.isArray(species) && species.length > 0, 'Missing species results.');
  species.forEach((p, i) => {
    const left = p[remaining];
    requireValue(count(left), 'Missing remaining population.');
    requireValue(
      [p.injected, p.wall, p.end, p.source, left].every(count) && p.injected > 0,
      'Invalid population counts.',
    );
    requireValue(
      p.wall + p.end + p.source + left === p.injected,
      'Population ledger does not close.',
    );
    s.counts.push({
      speciesIndex: i,
      injected: p.injected,
      wall: p.wall,
      end: p.end,
      source: p.source,
      remaining: left,
    });
  });
}
function injectedSpecies(
  c: RunConfig | DoublewellConfig,
  r: { species: (Population & { massU: number; chargeState: number })[] },
) {
  const expected = c.species ?? [
    { massU: 40, chargeState: 1 },
    { massU: 84, chargeState: 1 },
  ];
  requireValue(
    r.species.length === expected.length &&
      r.species.every(
        (p, i: number) =>
          p.injected === c.particlesPerSpecies &&
          p.massU === expected[i].massU &&
          p.chargeState === expected[i].chargeState,
      ),
    'Result species/injected count differs from the accepted request.',
  );
}
function imposedFields(
  s: SurfaceSnapshot,
  c: RunConfig | DoublewellConfig | GeometryConfig,
  quartic = false,
) {
  const radii = Array.from({ length: 65 }, (_, i) => (c.radius * i) / 64);
  const model = {
    ...c,
    length: c.length,
    voltage: 'mode' in c && c.mode === 'icr' ? 0 : c.voltage,
    quadraticShape: 'quadraticShape' in c ? (c.quadraticShape ?? 1) : 1,
  };
  requireValue(finite(model.voltage) && finite(model.magneticT), 'Missing imposed field inputs.');
  const samples = radii.map((r) =>
    quartic ? quarticFields([r, 0, 0], model) : fields([r, 0, 0], model),
  );
  const scope =
    'The laboratory field is a prescribed input. It has no axial or azimuthal variation. The plasma does not change these prescribed fields.';
  field(s, {
    id: 'electric-radial',
    label: 'Radial electric field',
    unit: 'V/m',
    coordinate: 'radius',
    measure: 'point',
    region: 'plasma',
    positionsM: radii,
    values: samples.map((v) => v.electric[0]),
    scope,
  });
  field(s, {
    id: 'magnetic-axial',
    label: 'Axial magnetic field',
    unit: 'T',
    coordinate: 'radius',
    measure: 'point',
    region: 'plasma',
    positionsM: radii,
    values: samples.map((v) => v.magnetic[2]),
    scope,
  });
  field(s, {
    id: 'potential',
    label: 'Laboratory potential',
    unit: 'V',
    coordinate: 'radius',
    measure: 'point',
    region: 'plasma',
    positionsM: radii,
    values: radii.map((r) =>
      quartic ? quarticPotential([r, 0, 0], model) : model.voltage * (1 - (r / model.radius) ** 2),
    ),
    scope,
  });
}
function orbit(s: SurfaceSnapshot, c: RunConfig, r: OrbitResult) {
  cylinder(s, c);
  counts(s, r.species, 'remaining');
  injectedSpecies(c, r);
  imposedFields(s, c);
  requireValue(
    (c.mode ?? 'rotating') === s.model,
    'Orbit mode does not match the completed request.',
  );
  r.species.forEach((p, i: number) => {
    requireValue(
      Array.isArray(p.impacts) && Array.isArray(p.paths),
      'Missing orbit event/path samples.',
    );
    requireValue(p.impacts.length === p.wall + p.end + p.source, 'Unexpected orbit impact event.');
    for (const d of ['wall', 'end', 'source'] as const)
      requireValue(
        p.impacts.filter((e) => e.destination === d).length === p[d],
        'Impact ledger does not match counts.',
      );
    p.impacts.forEach((e) => {
      requireValue(
        ['wall', 'end', 'source'].includes(e.destination) &&
          vector(e.position) &&
          finite(e.time) &&
          e.time >= 0 &&
          e.time <= c.duration &&
          finite(e.kineticEV) &&
          e.kineticEV >= 0,
        'Invalid positioned impact.',
      );
      const radius = Math.hypot(e.position[0], e.position[1]),
        z = e.position[2];
      requireValue(
        radius <= c.radius + 1e-9 && z >= -1e-9 && z <= c.length + 1e-9,
        'Impact outside the solver cylinder.',
      );
      requireValue(
        e.destination === 'wall'
          ? close(radius, c.radius)
          : close(z, e.destination === 'source' ? 0 : c.length),
        'Impact does not lie on its named boundary.',
      );
      s.impacts.push({
        speciesIndex: i,
        destination: e.destination,
        timeS: e.time,
        positionM: e.position,
        injected: p.injected,
        kineticEV: e.kineticEV,
        scope: 'positioned-event',
      });
    });
    p.paths.forEach((path) => {
      requireValue(
        Array.isArray(path.positions) && path.positions.length > 0 && path.positions.every(vector),
        'Invalid display path.',
      );
      s.tracks.push({
        speciesIndex: i,
        positionsM: path.positions,
        scope: 'This sampled trajectory shows part of the population. It does not give density.',
      });
    });
  });
  s.timeS = c.duration;
  s.unsupported.push(
    'The injected representatives have no physical particle weights. Thus, they do not give density, local heat flux, or physical throughput.',
  );
  if (s.model === 'icr')
    s.unsupported.push(
      'The RF electric field is transverse and changes with time. The radial field map does not include RF.',
    );
}
function equilibrium(s: SurfaceSnapshot, c: EquilibriumConfig, r: EquilibriumResult) {
  cylinder(s, c);
  requireValue(
    Array.isArray(r.profiles) && r.profiles.length >= 2 && Array.isArray(r.species),
    'Missing equilibrium profiles.',
  );
  const profiles = r.profiles,
    x = profiles.map((p) => p.radius),
    n = r.species.length;
  requireValue(close(x[0], 0) && close(x.at(-1)!, c.radius), 'Equilibrium radial bounds mismatch.');
  requireValue(
    profiles.every(
      (p) => p.ionDensities?.length === n && p.ionDensities.every((v) => finite(v) && v >= 0),
    ),
    'Invalid equilibrium densities.',
  );
  const sum = profiles.map((p) => p.ionDensities.reduce((a: number, b: number) => a + b, 0));
  requireValue(sum.every(positive), 'Empty equilibrium composition.');
  const gaussian =
      'gaussianProfiles' in r ? (r as GaussianCentrifugeResult).gaussianProfiles : undefined,
    model = 'model' in r ? r.model : undefined;
  requireValue(
    c.closure === 'magnetic-gaussian'
      ? model === 'coupled-magnetic-gaussian'
      : c.closure === 'gaussian'
        ? model === 'prescribed-gaussian'
        : !model,
    'Equilibrium closure mismatch.',
  );
  if (gaussian)
    requireValue(
      gaussian.length === x.length &&
        gaussian.every((p, i: number) => p.radius === x[i] && positive(p.totalIonDensityM3)),
      'Mismatched Gaussian profiles.',
    );
  for (let i = 0; i < n; i++) {
    const scope =
      'These are radial equilibrium samples with no azimuthal variation. The model does not calculate an axial profile or collection.';
    field(
      s,
      {
        id: `fraction-${i}`,
        label: `Species ${i + 1} number fraction`,
        unit: 'fraction',
        coordinate: 'radius',
        measure: 'point',
        region: 'plasma',
        positionsM: x,
        values: profiles.map((p, j: number) => p.ionDensities[i] / sum[j]),
        speciesIndex: i,
        scope,
      },
      [0, 1],
    );
    field(s, {
      id: `density-${i}`,
      label: `Species ${i + 1} density`,
      unit: gaussian ? 'm⁻³' : 'n / n_axis',
      coordinate: 'radius',
      measure: 'point',
      region: 'plasma',
      positionsM: x,
      values: profiles.map((p, j: number) =>
        gaussian ? (gaussian[j].totalIonDensityM3 * p.ionDensities[i]) / sum[j] : p.ionDensities[i],
      ),
      speciesIndex: i,
      scope,
    });
  }
  field(s, {
    id: 'effective-potential',
    label: 'Rotating-frame potential ψ',
    unit: 'V',
    coordinate: 'radius',
    measure: 'point',
    region: 'plasma',
    positionsM: x,
    values: profiles.map((p) => p.effectivePotentialV),
    scope: 'ψ = φ − Ω∫Bz r dr. This is the rotating-frame potential, not the laboratory potential.',
  });
  if (gaussian) {
    for (const [id, label, unit, property] of [
      ['potential', 'Laboratory potential', 'V', 'laboratoryPotentialV'],
      ['electric-radial', 'Radial electric field', 'V/m', 'electricFieldVM'],
      ['current-azimuthal', 'Azimuthal current density', 'A/m²', 'currentDensityAM2'],
      ['ion-velocity', 'Ion azimuthal velocity', 'm/s', 'ionVelocityMS'],
    ] as const)
      field(s, {
        id,
        label,
        unit,
        coordinate: 'radius',
        measure: 'point',
        region: 'plasma',
        positionsM: x,
        values: gaussian.map((p) => p[property]),
        scope: 'This radial equilibrium uses a prescribed Gaussian density profile.',
      });
    field(s, {
      id: 'magnetic-axial',
      label: 'Axial magnetic field',
      unit: 'T',
      coordinate: 'radius',
      measure: 'point',
      region: 'plasma',
      positionsM: x,
      values: gaussian.map((p) =>
        'magneticFieldT' in p ? (p as MagneticCentrifugeProfile).magneticFieldT : c.magneticT!,
      ),
      scope:
        model === 'coupled-magnetic-gaussian'
          ? 'This bounded radial equilibrium includes the magnetic-field response.'
          : 'The magnetic field is uniform and prescribed. Its perturbation diagnostic does not change the solution.',
    });
  } else
    s.unsupported.push(
      'The common-corotation closure gives normalized density and ψ, without absolute density, laboratory potential, or electric and magnetic fields.',
    );
  s.unsupported.push(
    'Radial equilibrium does not give throughput, equilibration time, collector impacts, or thermal engineering results.',
  );
}
function doublewell(s: SurfaceSnapshot, c: DoublewellConfig, r: DoublewellResult) {
  cylinder(s, c);
  counts(s, r.species, 'active');
  injectedSpecies(c, r);
  imposedFields(s, c, true);
  s.timeS = c.duration;
  const density = r.curves?.filter(
    (p) => p.xLabel === 'Radius (m)' && p.yLabel === 'Final axially averaged active density (m⁻³)',
  );
  requireValue(density?.length === r.species.length, 'Missing final double-well density curves.');
  density.forEach((p, i: number) => {
    requireValue(
      p.x.length === 20 &&
        p.x.every((v: number, j: number) => close(v, (c.radius * (j + 0.5)) / 20)) &&
        p.y.every((v) => finite(v) && v >= 0),
      'Invalid annular density samples.',
    );
    field(s, {
      id: `density-${i}`,
      label: `Species ${i + 1} final active density`,
      unit: 'm⁻³',
      coordinate: 'radius',
      measure: 'cell-average',
      region: 'plasma',
      positionsM: p.x,
      values: p.y,
      boundsM: Array.from({ length: 21 }, (_, j) => (c.radius * j) / 20),
      speciesIndex: i,
      scope:
        'The final active marker inventory uses the exact annular volume and full column length to give density. No axial or azimuthal detail is available.',
    });
    const species = r.species[i];
    requireValue(Array.isArray(species.impacts), 'Missing double-well impacts.');
    const volume = Math.PI * c.radius ** 2 * c.length;
    const support =
      c.initialState === 'equilibrium'
        ? volume
        : Math.PI * c.sourceRadius ** 2 * c.length * c.pulseLengthFraction;
    const weight = (c.densityM3 * support) / (2 * c.particlesPerSpecies);
    const inventory = p.y.reduce(
      (sum: number, v: number, j: number) => sum + (v * volume * ((j + 1) ** 2 - j * j)) / 400,
      0,
    );
    requireValue(
      close(inventory, species.active * weight, Math.max(weight, 1e-100)),
      'Annular density does not close the active population ledger.',
    );
    requireValue(
      species.impacts.length === species.wall + species.end + species.source,
      'Unexpected double-well impact event.',
    );
    for (const d of ['wall', 'source', 'end'] as const)
      requireValue(
        species.impacts.filter((e) => e.destination === d).length === species[d],
        'Double-well impact ledger mismatch.',
      );
    species.impacts.forEach((e) => {
      requireValue(
        ['wall', 'end', 'source'].includes(e.destination) &&
          finite(e.radius) &&
          e.radius >= 0 &&
          e.radius <= c.radius + 1e-9 &&
          finite(e.time) &&
          e.time >= 0 &&
          e.time <= c.duration &&
          finite(e.energyJ),
        'Invalid radial impact.',
      );
      s.impacts.push({
        speciesIndex: i,
        destination: e.destination,
        timeS: e.time,
        radiusM: e.radius,
        hamiltonianJ: e.energyJ,
        injected: species.injected,
        scope: 'radial-event-only',
      });
    });
  });
  const [a, b] = density;
  if (b) {
    // Empty cells have no defined composition. Do not replace 0/0 with a colour.
    const occupied = a.y.map((v: number, i: number) => v + b.y[i] > 0);
    if (occupied.every(Boolean))
      field(
        s,
        {
          id: 'fraction-1',
          label: 'Species 2 active number fraction',
          unit: 'fraction',
          coordinate: 'radius',
          measure: 'cell-average',
          region: 'plasma',
          positionsM: a.x,
          values: a.y.map((v: number, i: number) => b.y[i] / (v + b.y[i])),
          boundsM: Array.from({ length: 21 }, (_, j) => (c.radius * j) / 20),
          speciesIndex: 1,
          scope:
            'This ratio uses the final species inventories in each annulus. It is an axial average.',
        },
        [0, 1],
      );
    else
      s.unsupported.push(
        'The number fraction is undefined in empty annuli. Use species density to examine those regions.',
      );
  }
  s.unsupported.push(
    'Without saved impact azimuth or axial wall positions, radius data cannot show local collector hotspots.',
  );
  s.unsupported.push(
    'The final density is an axial average from finite markers, not evidence of accurate collision transport.',
  );
}
function reduced(
  s: SurfaceSnapshot,
  c: GeometryConfig | TransportConfig,
  r: GeometryResult | TransportResult,
) {
  requireValue(Array.isArray(r.curves) && r.curves.length > 0, 'Missing reduced-model curves.');
  if ('radius' in c) cylinder(s, c);
  if (s.model === 'gyro') {
    r.curves.forEach((p, i: number) => {
      requireValue(
        p.xLabel === 'Transverse x (m)' &&
          p.yLabel === 'Transverse y (m)' &&
          p.x.length === p.y.length &&
          p.x.every(finite) &&
          p.y.every(finite),
        'Invalid gyro locus.',
      );
      s.tracks.push({
        speciesIndex: i,
        positionsM: p.x.map((x: number, j: number) => [x, p.y[j], 0]),
        scope:
          'This exact transverse locus uses one particle energy in the z=0 plane. It does not give axial trajectories or endpoints at one time.',
      });
    });
    s.unsupported.push(
      'The gyro locus does not include a finite chamber, RF, population density, or collection calculation.',
    );
  } else if (s.model === 'doublewell') {
    r.curves.forEach((p, i: number) => {
      requireValue(
        p.xLabel === 'Radius (m)' && p.yLabel === 'Effective energy (eV)',
        'Invalid effective-energy profile.',
      );
      field(s, {
        id: `effective-energy-${i}`,
        label: `Species ${i + 1} effective radial energy`,
        unit: 'eV',
        coordinate: 'radius',
        measure: 'point',
        region: 'plasma',
        positionsM: p.x,
        values: p.y,
        speciesIndex: i,
        scope:
          'This slice uses one canonical angular momentum. The plot does not show the inner-axis region. No physical wall is present there.',
      });
    });
    requireValue('radius' in c, 'Missing effective-potential geometry.');
    imposedFields(s, { ...c, quadraticShape: c.quadraticShape ?? 1 }, true);
    s.unsupported.push(
      'An effective-potential profile does not give population density, collision transport into each well, or product purity.',
    );
  } else if (s.model === 'curved') {
    requireValue(
      r.curves.every(
        (p) => p.xLabel === 'Arc length (m)' && p.yLabel === 'Cross-field deflection (m)',
      ),
      'Invalid curved-field result.',
    );
    s.domain = { kind: 'reference', lengthM: c.length };
    s.unsupported.push(
      'The guiding-center curves give arc length and deflection only. They do not calculate full toroidal vector fields, channel cross-section, or collector surfaces.',
    );
  } else {
    s.domain = { kind: 'reference' };
    s.unsupported.push(
      'This reduced calculation does not give a local surface field. Its result curves are available in the plots.',
    );
  }
}
function target(
  s: SurfaceSnapshot,
  c: CoupledTargetConfig,
  r: TargetResult,
  selected: TargetResult['final'],
  source: FusionBeamConfig,
) {
  requireValue(
    r.model === 'coupled-depth-target-scenario' &&
      Array.isArray(r.history) &&
      r.history.includes(selected),
    'Selected target state must be an accepted history sample.',
  );
  const reaction = r.reactionOutput;
  requireValue(
    reaction?.reaction === 'D–T' &&
      typeof reaction.limitation === 'string' &&
      reaction.limitation.length > 0,
    'Missing or unsupported target reaction scope.',
  );
  requireValue(
    positive(c.filmThicknessM) &&
      positive(c.backingThicknessM) &&
      count(c.depthCells) &&
      c.depthCells > 0 &&
      count(c.backingCells) &&
      c.backingCells > 0,
    'Invalid material geometry.',
  );
  requireValue(positive(source?.beamAreaM2), 'Missing accepted beam area.');
  const n = c.depthCells,
    m = c.backingCells;
  requireValue(
    selected.depthM?.length === n &&
      selected.thermalDepthM?.length === n + m &&
      selected.temperatureK?.length === n + m,
    'Missing film/backing thermal state.',
  );
  requireValue(
    selected.depthM.every((v: number, i: number) =>
      close(v, ((i + 0.5) * c.filmThicknessM) / n, c.filmThicknessM),
    ),
    'Film centers do not match accepted geometry.',
  );
  const thermal = selected.thermalDepthM;
  requireValue(
    thermal.every((v: number, i: number) =>
      close(
        v,
        i < n
          ? ((i + 0.5) * c.filmThicknessM) / n
          : (backingCellEdge(c, i - n) + backingCellEdge(c, i - n + 1)) / 2,
        c.filmThicknessM + c.backingThicknessM,
      ),
    ),
    'Thermal centers do not match material regions.',
  );
  requireValue(
    selected.temperatureK.every(positive) && finite(selected.timeS) && selected.timeS >= 0,
    'Invalid target temperature/time.',
  );
  for (const name of ['tritiumFraction', 'deuteriumFraction', 'vacancyFraction'] as const)
    requireValue(
      selected[name]?.length === n &&
        selected[name].every((v) => finite(v) && v >= 0 && v <= 1 + 1e-12),
      'Invalid film site fraction.',
    );
  requireValue(
    selected.tritiumFraction.every((v: number, i: number) =>
      close(v + selected.deuteriumFraction[i] + selected.vacancyFraction[i], 1),
    ),
    'Target site ledger does not close.',
  );
  s.domain = {
    kind: 'target',
    filmThicknessM: c.filmThicknessM,
    backingThicknessM: c.backingThicknessM,
    beamAreaM2: source.beamAreaM2,
  };
  s.timeS = selected.timeS;
  const fullThermalDomain: [number, number] = [
    Math.min(...selected.temperatureK),
    Math.max(...selected.temperatureK),
  ];
  for (const region of ['film', 'backing'] as const) {
    const start = region === 'film' ? 0 : n,
      end = region === 'film' ? n : n + m,
      offset = region === 'film' ? 0 : c.filmThicknessM;
    const width = region === 'film' ? c.filmThicknessM : c.backingThicknessM,
      cells = end - start;
    field(
      s,
      {
        id: `temperature-${region}`,
        label: `${region} temperature`,
        unit: 'K',
        coordinate: 'depth',
        measure: 'cell-average',
        region,
        positionsM: thermal.slice(start, end),
        values: selected.temperatureK.slice(start, end),
        boundsM: Array.from({ length: cells + 1 }, (_, i) =>
          region === 'film' ? offset + (i * width) / cells : backingCellEdge(c, i),
        ),
        scope:
          'This accepted 1D cell average is uniform across the specified illuminated area. The display does not smooth temperature differences across material interfaces or thermal contacts.',
      },
      fullThermalDomain,
    );
  }
  for (const name of ['tritiumFraction', 'deuteriumFraction', 'vacancyFraction'] as const)
    field(
      s,
      {
        id: name,
        label: name.replace('Fraction', ' site fraction'),
        unit: 'fraction',
        coordinate: 'depth',
        measure: 'cell-average',
        region: 'film',
        positionsM: selected.depthM,
        values: selected[name],
        boundsM: Array.from({ length: n + 1 }, (_, i) => (i * c.filmThicknessM) / n),
        scope: 'This accepted site occupancy applies to the film, not the backing.',
      },
      [0, 1 + 1e-12],
    );
  for (const [id, property, unit] of [
    ['neutron-rate', 'neutronRateS', 's⁻¹'],
    ['assembly-heat', 'assemblyHeatW', 'W'],
  ] as const) {
    requireValue(
      finite(selected[property]) && selected[property] >= 0,
      'Invalid accepted target output.',
    );
    s.scalars.push({
      id,
      ...(id === 'neutron-rate' ? { label: `${reaction.reaction} neutron rate` } : {}),
      value: selected[property],
      unit,
      scope:
        'This output applies to the complete illuminated assembly. It has no lateral distribution.',
    });
  }
  s.unsupported.push(reaction.limitation);
  s.unsupported.push(
    'The 1D target model does not calculate lateral temperature hotspots, radial beam profile, backing isotope occupancy, deformation, or stress.',
  );
}

/** Never publish stale output under new geometry/inputs. No fallback to a prior run. */
export function surfaceState(request: SurfaceRequest): SurfaceState {
  if (request.pending)
    return {
      status: 'pending',
      reason: 'The calculation for the current settings is not complete.',
    };
  try {
    const { model, settings: c, result: r } = request;
    requireValue(model === request.acceptedModel, 'Accepted model differs from the current model.');
    requireValue(
      key(c) === key(request.acceptedSettings),
      'Accepted settings differ from the current settings.',
    );
    requireValue(r && typeof r === 'object', 'No accepted result.');
    if ('config' in r)
      requireValue(
        key(r.config) === key(request.acceptedSettings),
        'Result configuration differs from accepted settings.',
      );
    const s: SurfaceSnapshot = {
      model,
      timeS: null,
      domain: { kind: 'reference' },
      fields: [],
      tracks: [],
      impacts: [],
      counts: [],
      scalars: [],
      unsupported: [],
    };
    if (model === 'rotating' || model === 'icr') orbit(s, c as RunConfig, r as OrbitResult);
    else if (model === 'centrifuge') equilibrium(s, c as EquilibriumConfig, r as EquilibriumResult);
    else if (model === 'doublewell-dynamics')
      doublewell(s, c as DoublewellConfig, r as DoublewellResult);
    else if (model === 'marathon' || model === 'coupled-target' || model === 'beam-target') {
      requireValue(
        key(request.source) === key(request.acceptedSource),
        'Accepted beam source differs from the current source.',
      );
      target(
        s,
        c as CoupledTargetConfig,
        r as TargetResult,
        request.selectedState as TargetResult['final'],
        request.source as FusionBeamConfig,
      );
    } else if (
      [
        'gyro',
        'curved',
        'doublewell',
        'mirror',
        'centrifugal',
        'poms',
        'azimuthal',
        'advection',
        'diffusion',
        'mobility',
        'ionization',
        'transit',
      ].includes(model)
    )
      reduced(s, c as GeometryConfig | TransportConfig, r as GeometryResult | TransportResult);
    else if (
      ['blanket', 'future-blanket', 'research', 'research-replay', 'reference'].includes(model)
    )
      s.unsupported.push(
        'This view shows reference geometry and recorded evidence only. It does not give a spatial solution or engineering prediction for current inputs.',
      );
    else throw new RangeError('Unknown surface model.');
    // Comparable species use a common colour scale for each quantity/unit.
    for (const prefix of ['density-', 'effective-energy-']) {
      const group = s.fields.filter((f) => f.id.startsWith(prefix));
      if (group.length > 1) {
        const domain: [number, number] = [
          Math.min(...group.map((f) => f.domain[0])),
          Math.max(...group.map((f) => f.domain[1])),
        ];
        group.forEach((f) => {
          f.domain = domain;
        });
      }
    }
    return { status: 'ready', snapshot: s };
  } catch (error) {
    return { status: 'invalid', reason: error instanceof Error ? error.message : String(error) };
  }
}

/** Raw sample picking: right cell owns an internal face; final cell owns the last
 * boundary. Outside support returns null. Point ties choose the lower sample. */
export function sampleSurfaceField(f: SurfaceField, coordinateM: number) {
  if (!finite(coordinateM)) return null;
  let index = -1;
  if (f.measure === 'cell-average') {
    const b = f.boundsM!;
    if (coordinateM < b[0] || coordinateM > b.at(-1)!) return null;
    index =
      coordinateM === b.at(-1)
        ? f.values.length - 1
        : b.findIndex((v, i) => i < b.length - 1 && coordinateM >= v && coordinateM < b[i + 1]);
  } else {
    if (coordinateM < f.positionsM[0] || coordinateM > f.positionsM.at(-1)!) return null;
    index = f.positionsM.reduce(
      (best, v, i) =>
        Math.abs(v - coordinateM) < Math.abs(f.positionsM[best] - coordinateM) ? i : best,
      0,
    );
  }
  return index < 0
    ? null
    : {
        index,
        positionM: f.positionsM[index],
        value: f.values[index],
        unit: f.unit,
        ...(f.boundsM
          ? { boundsM: [f.boundsM[index], f.boundsM[index + 1]] as [number, number] }
          : {}),
      };
}
