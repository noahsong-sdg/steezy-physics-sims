import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { readSicTransport, readSicVacancyTransport } from '../src/antares-transport.js';

// Synthetic reader fixture only. These values do not represent a vacancy calculation.
function fixture() {
  const data = JSON.parse(
    readFileSync(new URL('../web-assets/data/antares-sic-transport.json', import.meta.url), 'utf8'),
  );
  data.run = 'synthetic-vacancy-reader-fixture';
  Object.assign(data.parameters, {
    transverse: 3,
    length: 12,
    atoms: 863,
    vacancy: {
      species: 'C',
      count: 1,
      original_lattice_sites: 864,
      fraction_of_original_sites: 1 / 864,
      removed_atom_id: 256,
      initial_position_A: [7.63, 7.63, 14.17],
      selection: 'carbon nearest the first periodic heat-path midpoint',
      identity_basis: 'initial perfect lattice before atom-ID compaction',
    },
  });
  for (const key of ['vacancy-perfect-lattice.data', 'vacancy-initial.data'])
    data.sourceSha256[key] = 'a'.repeat(64);
  return data;
}

test('vacancy records require an explicit reader and retain failed transport screens', () => {
  const raw = fixture(),
    before = JSON.stringify(raw),
    data = readSicVacancyTransport(raw);
  assert.equal(data.parameters.atoms, 863);
  assert.equal(data.parameters.vacancy.species, 'C');
  assert.equal(data.analysis.checks.block_sampling, false);
  assert.equal(JSON.stringify(raw), before);
  assert.throws(() => readSicTransport(raw), /perfect-crystal lesson/);
  assert.throws(
    () =>
      readSicVacancyTransport(
        JSON.parse(
          readFileSync(
            new URL('../web-assets/data/antares-sic-transport.json', import.meta.url),
            'utf8',
          ),
        ),
      ),
    /carbon-site identity/,
  );
});

test('vacancy reader rejects stale counts, missing provenance, and invalid site identities', () => {
  for (const change of [
    (d: ReturnType<typeof fixture>) => {
      d.parameters.atoms = 864;
    },
    (d: ReturnType<typeof fixture>) => {
      d.parameters.vacancy.species = 'Si';
    },
    (d: ReturnType<typeof fixture>) => {
      d.parameters.vacancy.count = 2;
    },
    (d: ReturnType<typeof fixture>) => {
      d.parameters.vacancy.original_lattice_sites = 863;
    },
    (d: ReturnType<typeof fixture>) => {
      d.parameters.vacancy.fraction_of_original_sites = 1 / 863;
    },
    (d: ReturnType<typeof fixture>) => {
      d.parameters.vacancy.removed_atom_id = true;
    },
    (d: ReturnType<typeof fixture>) => {
      d.parameters.vacancy.removed_atom_id = 865;
    },
    (d: ReturnType<typeof fixture>) => {
      d.parameters.vacancy.initial_position_A[0] = NaN;
    },
    (d: ReturnType<typeof fixture>) => {
      d.parameters.vacancy.identity_basis = 'compacted IDs';
    },
    (d: ReturnType<typeof fixture>) => {
      delete d.sourceSha256['vacancy-initial.data'];
    },
  ]) {
    const data = fixture();
    change(data);
    assert.throws(() => readSicVacancyTransport(data), /carbon-site identity/);
  }
  const incomplete = fixture();
  incomplete.energy.pop();
  assert.throws(() => readSicVacancyTransport(incomplete), /incomplete or invalid/);
});
