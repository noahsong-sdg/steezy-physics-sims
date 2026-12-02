import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as T from 'three';
import { readVacancies, buildStaticStructure } from '../src/antares-vacancies.js';
const record = () =>
  JSON.parse(
    readFileSync(new URL('../web-assets/data/antares-sic-vacancies.json', import.meta.url), 'utf8'),
  );
test('static structures retain actual counts, energies, and separate configurations', () => {
  const d = readVacancies(record());
  assert.ok(Object.values(d.checks).every(Boolean));
  for (const r of d.structures) {
    assert.equal(r.perfect.species.length, 1000);
    assert.equal(r.relaxed.species.length, 999);
    assert.equal(r.initial.species.length, 999);
    assert.notDeepEqual(r.initial.positionsA, r.relaxed.positionsA);
  }
  assert.ok(Math.abs(d.structures[0].formationEnergyEV - 1.9046398889) < 1e-8);
  assert.ok(Math.abs(d.structures[1].formationEnergyEV - 4.5550466248) < 1e-8);
});
test('static reader rejects stale trajectory shape, wrong species counts, and nonfinite coordinates', () => {
  for (const mutate of [
    (d: any) => {
      delete d.structures[0].formationTerms;
    },
    (d: any) => {
      d.structures[0].formationTerms.chemicalPotentialEV *= -1;
    },
    (d: any) => {
      d.structures[0].formationEnergyEV += 0.1;
    },
    (d: any) => {
      d.checks.unrelated = d.checks.relaxed_forces;
      delete d.checks.relaxed_forces;
    },
    (d: any) => {
      d.kind = 'sic-stability-pilot-v1';
    },
    (d: any) => {
      d.structures[0].relaxed.species[0] = 2;
    },
    (d: any) => {
      d.structures[0].initial.positionsA[0][0] = NaN;
    },
    (d: any) => {
      d.structures[0].relaxed.positionsA.pop();
    },
  ]) {
    const d = record();
    mutate(d);
    assert.throws(() => readVacancies(d), /incomplete or invalid/);
  }
});
test('static renderer uses recorded coordinates and releases all geometry', () => {
  const s = readVacancies(record()).structures[0].relaxed,
    m = buildStaticStructure(s),
    matrix = new T.Matrix4();
  const silicon = m.root.children[0] as T.InstancedMesh;
  silicon.getMatrixAt(0, matrix);
  const first = s.species.indexOf(1),
    expected = s.positionsA[first].map((x, j) => x - (s.boundsA[j][0] + s.boundsA[j][1]) / 2);
  assert.ok(
    new T.Vector3()
      .setFromMatrixPosition(matrix)
      .distanceTo(new T.Vector3(...(expected as [number, number, number]))) < 1e-5,
  );
  let disposed = 0;
  for (const child of m.root.children as T.Mesh[])
    child.geometry.addEventListener('dispose', () => disposed++);
  m.dispose();
  assert.equal(disposed, 3);
  assert.equal(m.root.children.length, 0);
});

test('raw vacancy energies reproduce both species references and formation energies', () => {
  const d = readVacancies(record()),
    refs = d.elementalChemicalPotentialsEVPerAtom;
  for (const r of d.structures) {
    const t = r.formationTerms,
      muSic = (2 * t.perfectEnergyEV) / r.perfect.species.length;
    const mu = (muSic + (r.removedType === 1 ? refs.Si - refs.C : refs.C - refs.Si)) / 2;
    assert.ok(Math.abs(mu - t.chemicalPotentialEV) < 1e-12);
    assert.ok(Math.abs(t.defectEnergyEV - t.perfectEnergyEV + mu - r.formationEnergyEV) < 1e-10);
  }
});
