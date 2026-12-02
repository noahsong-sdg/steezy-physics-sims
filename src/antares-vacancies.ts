import * as T from 'three';

export interface StaticStructure {
  boundsA: number[][];
  species: number[];
  positionsA: number[][];
  sha256: string;
}
export interface VacancyRecord {
  kind: 'sic-static-vacancies-v1';
  source: string;
  scope: string;
  checks: Record<string, boolean>;
  elementalChemicalPotentialsEVPerAtom: { Si: number; C: number };
  potentialSha256: string;
  verificationSha256: string;
  structures: {
    removedType: number;
    cells: number;
    displacementSeed: number;
    removedPositionA: number[];
    formationEnergyEV: number;
    formationTerms: {
      perfectEnergyEV: number;
      defectEnergyEV: number;
      chemicalPotentialEV: number;
    };
    initial: StaticStructure;
    relaxed: StaticStructure;
    perfect: StaticStructure;
  }[];
}
export function readVacancies(value: unknown): VacancyRecord {
  const d = value as VacancyRecord;
  const finite = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x);
  const hash = (x: unknown) => typeof x === 'string' && /^[a-f0-9]{64}$/.test(x);
  const checks = [
    'finite_records',
    'relaxed_pressure',
    'relaxed_forces',
    'atom_counts',
    'species_counts',
    'size_convergence',
    'carbon_table_agreement',
    'silicon_table_agreement',
  ];
  const references = d?.elementalChemicalPotentialsEVPerAtom;
  const point = (p: unknown) => Array.isArray(p) && p.length === 3 && p.every(finite);
  const structure = (s: StaticStructure, n: number, counts: number[]) =>
    s &&
    hash(s.sha256) &&
    Array.isArray(s.boundsA) &&
    s.boundsA.length === 3 &&
    s.boundsA.every((b) => Array.isArray(b) && b.length === 2 && b.every(finite) && b[1] > b[0]) &&
    Array.isArray(s.species) &&
    s.species.length === n &&
    s.species.every((x) => x === 1 || x === 2) &&
    counts.every((count, i) => s.species.filter((x) => x === i + 1).length === count) &&
    Array.isArray(s.positionsA) &&
    s.positionsA.length === n &&
    s.positionsA.every(point);
  if (
    !d ||
    !references ||
    !finite(references.Si) ||
    !finite(references.C) ||
    d.kind !== 'sic-static-vacancies-v1' ||
    typeof d.source !== 'string' ||
    typeof d.scope !== 'string' ||
    !hash(d.potentialSha256) ||
    !hash(d.verificationSha256) ||
    !d.checks ||
    Object.keys(d.checks).length !== 8 ||
    !checks.every((key) => typeof d.checks[key] === 'boolean') ||
    !Array.isArray(d.structures) ||
    d.structures.length !== 2 ||
    !d.structures.every((r, i) => {
      if (
        !r ||
        r.removedType !== [2, 1][i] ||
        !Number.isInteger(r.cells) ||
        r.cells < 1 ||
        !Number.isInteger(r.displacementSeed) ||
        r.displacementSeed < 0 ||
        !finite(r.formationEnergyEV) ||
        !point(r.removedPositionA)
      )
        return false;
      const half = 4 * r.cells ** 3,
        counts = [half - Number(r.removedType === 1), half - Number(r.removedType === 2)];
      const terms = r.formationTerms;
      if (
        !terms ||
        ![terms.perfectEnergyEV, terms.defectEnergyEV, terms.chemicalPotentialEV].every(finite)
      )
        return false;
      const mu =
        (terms.perfectEnergyEV / half +
          (references.Si - references.C) * (r.removedType === 1 ? 1 : -1)) /
        2;
      if (
        Math.abs(mu - terms.chemicalPotentialEV) > 1e-8 ||
        Math.abs(terms.defectEnergyEV - terms.perfectEnergyEV + mu - r.formationEnergyEV) > 1e-8
      )
        return false;
      return (
        structure(r.perfect, 2 * half, [half, half]) &&
        structure(r.initial, 2 * half - 1, counts) &&
        structure(r.relaxed, 2 * half - 1, counts)
      );
    })
  )
    throw new Error('The static vacancy record is incomplete or invalid.');
  return d;
}

export function buildStaticStructure(data: StaticStructure) {
  const root = new T.Group(),
    matrix = new T.Matrix4(),
    center = data.boundsA.map((b) => (b[0] + b[1]) / 2);
  for (const kind of [1, 2]) {
    const mesh = new T.InstancedMesh(
      new T.SphereGeometry(kind === 1 ? 0.48 : 0.34, 12, 8),
      new T.MeshStandardMaterial({ color: kind === 1 ? 0xc4b47d : 0x649eaa, roughness: 0.6 }),
      data.species.filter((x) => x === kind).length,
    );
    let index = 0;
    data.species.forEach((species, i) => {
      if (species === kind) {
        matrix.makeTranslation(
          ...(data.positionsA[i].map((x, j) => x - center[j]) as [number, number, number]),
        );
        mesh.setMatrixAt(index++, matrix);
      }
    });
    mesh.computeBoundingSphere();
    root.add(mesh);
  }
  const lengths = data.boundsA.map((b) => b[1] - b[0]);
  root.add(
    new T.LineSegments(
      new T.EdgesGeometry(new T.BoxGeometry(...(lengths as [number, number, number]))),
      new T.LineBasicMaterial({ color: 0x829892 }),
    ),
  );
  return {
    root,
    dispose() {
      for (const object of root.children as (T.Mesh | T.LineSegments)[]) {
        if (object instanceof T.InstancedMesh) (object as T.InstancedMesh).dispose();
        (object.geometry as T.BufferGeometry).dispose();
        (object.material as T.Material).dispose();
      }
      root.clear();
    },
  };
}
