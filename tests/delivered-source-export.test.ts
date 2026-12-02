import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, writeFileSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { execFileSync } from 'node:child_process';

test('transport export preserves defaults and accepts the actual delivered source', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'delivered-source-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const exportTo = (name: string, frozen?: string) => {
    const path = join(dir, name);
    execFileSync(resolve('node_modules/.bin/tsx'), [
      'scripts/salamander/export-source.ts',
      path,
      '400',
      ...(frozen ? [frozen] : []),
    ]);
    return JSON.parse(readFileSync(path, 'utf8'));
  };
  const defaults = exportTo('default.json');
  const explicit = join(dir, 'explicit.json');
  writeFileSync(explicit, JSON.stringify({ beam: defaults.beam, target: defaults.target }));
  assert.deepEqual(exportTo('explicit-output.json', explicit), defaults);
  const frozen = resolve('tests/fixtures/copper-joint-frozen.json');
  const expected = JSON.parse(readFileSync(frozen, 'utf8')),
    actual = exportTo('delivered.json', frozen);
  assert.deepEqual(actual.beam, expected.beam);
  assert.equal(actual.radiusM, Math.sqrt(expected.beam.beamAreaM2 / Math.PI));
  assert.equal(
    actual.formulaDensityPerM3,
    expected.beam.materialColumnM2 / expected.target.filmThicknessM,
  );
  assert.notEqual(actual.radiusM, defaults.radiusM);
  assert.ok(
    Math.abs(
      actual.bins.reduce((sum: number, b: { chargedHeatW: number }) => sum + b.chargedHeatW, 0) /
        actual.result.targetLayerHeatW -
        1,
    ) < 1e-10,
  );
  const invalid = join(dir, 'invalid.json');
  writeFileSync(invalid, '{}');
  assert.throws(() => exportTo('invalid-output.json', invalid), /frozen beam and target inputs/);
  assert.equal(existsSync(join(dir, 'invalid-output.json')), false);
});
