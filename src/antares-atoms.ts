import * as T from 'three';
import {
  readSicVacancyTransport,
  type SicTransport,
  type SicVacancyTransport,
} from './antares-transport.js';

export interface SicSnapshots {
  boundsA: number[][];
  species: number[];
  frames: { timePs: number; positions: number[][] }[];
}

export interface SicPilot extends SicSnapshots {
  kind: 'sic-stability-pilot-v1';
  temperature: number[][];
  trajectorySha256: string;
  verification: { checks: Record<string, boolean> };
  summary: {
    atoms: number;
    timestep_fs: number;
    mean_temperature_K: number;
    energy_drift_meV_per_atom_ps: number;
  };
}

/** Reject incomplete records before they enter the renderer. */
export function readSicPilot(value: unknown): SicPilot {
  const data = value as SicPilot;
  const finite = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x);
  if (
    !data ||
    data.kind !== 'sic-stability-pilot-v1' ||
    !Array.isArray(data.species) ||
    data.species.length === 0 ||
    !data.species.every((x) => x === 1 || x === 2) ||
    !Array.isArray(data.boundsA) ||
    data.boundsA.length !== 3 ||
    !data.boundsA.every(
      (b) => Array.isArray(b) && b.length === 2 && b.every(finite) && b[1] > b[0],
    ) ||
    !Array.isArray(data.frames) ||
    data.frames.length < 2 ||
    !data.frames.every(
      (f, i) =>
        f &&
        finite(f.timePs) &&
        f.timePs >= 0 &&
        (i === 0 || f.timePs > data.frames[i - 1].timePs) &&
        Array.isArray(f.positions) &&
        f.positions.length === data.species.length &&
        f.positions.every((p) => Array.isArray(p) && p.length === 3 && p.every(finite)),
    ) ||
    !Array.isArray(data.temperature) ||
    data.temperature.length < 2 ||
    !data.temperature.every(
      (p) => Array.isArray(p) && p.length === 2 && p.every(finite) && p[1] > 0,
    ) ||
    !data.summary ||
    data.summary.atoms !== data.species.length ||
    !finite(data.summary.timestep_fs) ||
    data.summary.timestep_fs <= 0 ||
    !finite(data.summary.mean_temperature_K) ||
    !finite(data.summary.energy_drift_meV_per_atom_ps) ||
    !data.verification ||
    !data.verification.checks ||
    typeof data.verification.checks.energy_drift_screen !== 'boolean' ||
    typeof data.verification.checks.energy_variation_screen !== 'boolean' ||
    typeof data.trajectorySha256 !== 'string' ||
    !/^[a-f0-9]{64}$/.test(data.trajectorySha256)
  )
    throw new Error('The SiC snapshot record is incomplete or invalid.');
  return data;
}

export interface SicTransportAtoms extends SicSnapshots {
  kind: 'sic-transport-snapshots-v1';
  run: string;
  parameters: SicTransport['parameters'];
  sourceSha256: Record<string, string>;
  temperature: number[][];
  trajectorySha256: string;
  checks: Record<string, boolean>;
  sourceSnapshotCount: number;
  snapshotStride: number;
}

/** Match transport snapshots to their complete profile and energy record. */
export function readSicTransportAtoms(value: unknown, transport: SicTransport): SicTransportAtoms {
  return readTransportSnapshots(value, transport, transport.parameters.atoms / 2);
}

export function readSicVacancyTransportAtoms(
  value: unknown,
  transport: SicVacancyTransport,
): SicTransportAtoms {
  const validated = readSicVacancyTransport(transport);
  return readTransportSnapshots(
    value,
    validated,
    validated.parameters.vacancy.original_lattice_sites / 2,
  );
}

function readTransportSnapshots(
  value: unknown,
  transport: SicTransport,
  silicon: number,
): SicTransportAtoms {
  const data = value as SicTransportAtoms,
    p = transport.parameters;
  const finite = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x);
  if (
    !data ||
    data.kind !== 'sic-transport-snapshots-v1' ||
    data.run !== transport.run ||
    JSON.stringify(data.parameters) !== JSON.stringify(p) ||
    JSON.stringify(data.sourceSha256) !== JSON.stringify(transport.sourceSha256) ||
    JSON.stringify(data.checks) !== JSON.stringify(transport.analysis.checks) ||
    !Number.isInteger(data.snapshotStride) ||
    data.snapshotStride < 1 ||
    data.sourceSnapshotCount !== p.measurement / 10000 + 1 ||
    !Array.isArray(data.boundsA) ||
    data.boundsA.length !== 3 ||
    !data.boundsA.every(
      (b, i) =>
        Array.isArray(b) &&
        b.length === 2 &&
        b.every(finite) &&
        Math.abs(b[1] - b[0] - p.box_lengths_A[i]) < 1e-9,
    ) ||
    !Array.isArray(data.species) ||
    data.species.length !== p.atoms ||
    data.species.filter((s) => s === 1).length !== silicon ||
    data.species.filter((s) => s === 2).length !== p.atoms - silicon ||
    !Array.isArray(data.frames) ||
    data.frames.length !== Math.ceil((data.sourceSnapshotCount - 1) / data.snapshotStride) + 1 ||
    !data.frames.every(
      (f, i) =>
        f &&
        finite(f.timePs) &&
        Math.abs(
          f.timePs -
            (Math.min(i * data.snapshotStride * 10000, p.measurement) * p.timestep_fs) / 1000,
        ) < 1e-9 &&
        Array.isArray(f.positions) &&
        f.positions.length === p.atoms &&
        f.positions.every((row) => Array.isArray(row) && row.length === 3 && row.every(finite)),
    ) ||
    !Array.isArray(data.temperature) ||
    data.temperature.length !== transport.energy.length ||
    !data.temperature.every(
      (row, i) =>
        Array.isArray(row) &&
        row.length === 2 &&
        row.every(finite) &&
        Math.abs(row[0] - transport.energy[i][0]) < 1e-9 &&
        row[1] > 0,
    ) ||
    typeof data.trajectorySha256 !== 'string' ||
    !/^[a-f0-9]{64}$/.test(data.trajectorySha256)
  )
    throw new Error('The transport snapshots do not match the complete transport record.');
  return data;
}

export function buildSicSnapshots(data: SicSnapshots) {
  const root = new T.Group(),
    matrix = new T.Matrix4();
  const center = data.boundsA.map((b) => (b[0] + b[1]) / 2),
    lengths = data.boundsA.map((b) => b[1] - b[0]);
  const meshes = [1, 2].map((species, i) => {
    const mesh = new T.InstancedMesh(
      new T.SphereGeometry(i === 0 ? 0.48 : 0.34, 12, 8),
      new T.MeshStandardMaterial({ color: i === 0 ? 0xc4b47d : 0x649eaa, roughness: 0.6 }),
      data.species.filter((s) => s === species).length,
    );
    root.add(mesh);
    return mesh;
  });
  const box = new T.LineSegments(
    new T.EdgesGeometry(new T.BoxGeometry(...(lengths as [number, number, number]))),
    new T.LineBasicMaterial({ color: 0x829892 }),
  );
  root.add(box);
  function frame(index: number) {
    if (!Number.isInteger(index) || index < 0 || index >= data.frames.length)
      throw new RangeError('Select a recorded snapshot.');
    const counts = [0, 0];
    for (let i = 0; i < data.species.length; i++) {
      const s = data.species[i] - 1,
        p = data.frames[index].positions[i];
      matrix.makeTranslation(...(p.map((v, j) => v - center[j]) as [number, number, number]));
      meshes[s].setMatrixAt(counts[s]++, matrix);
    }
    for (const mesh of meshes) {
      mesh.instanceMatrix.needsUpdate = true;
      mesh.computeBoundingSphere();
    }
  }
  function dispose() {
    for (const mesh of meshes) {
      mesh.dispose();
      mesh.geometry.dispose();
      (mesh.material as T.Material).dispose();
    }
    box.geometry.dispose();
    (box.material as T.Material).dispose();
    root.clear();
  }
  frame(0);
  return { root, frame, dispose };
}
