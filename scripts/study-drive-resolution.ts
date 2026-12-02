/** Resolve prescribed collision-rate contrasts with separate space and time sequences. */
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { execFileSync } from 'node:child_process';
import { simulateFuelCentrifuge, type FuelConfig } from '../src/fuel-centrifuge.js';
import { simulateFuelTransport } from '../src/fuel-transport.js';
const prior = 'output/graduate-drive-closure-20261129/campaign.json';
const source = JSON.parse(readFileSync(prior, 'utf8')) as {
  sourceSHA256: Record<string, string>;
  records: { name: string; config: FuelConfig }[];
};
const sha = (path: string) => createHash('sha256').update(readFileSync(path)).digest('hex');
for (const [path, digest] of Object.entries(source.sourceSHA256))
  if (path.startsWith('src/') && sha(path) !== digest)
    throw new Error(`Changed physical implementation: ${path}`);
const output = resolve(process.argv[2] ?? 'output/graduate-drive-resolution-20261129');
mkdirSync(output);
const files = [
  'scripts/study-drive-resolution.ts',
  'docs/requirements/studies/S-01-SEPARATION.md',
  ...Object.keys(source.sourceSHA256).filter((path) => path.startsWith('src/')),
];
const sourceSHA256 = Object.fromEntries(files.map((path) => [path, sha(path)]));
for (const file of files) {
  const target = resolve(output, 'source', file);
  mkdirSync(resolve(target, '..'), { recursive: true });
  writeFileSync(target, readFileSync(file));
}
const records = [];
for (const name of ['baseline', 'collisionHz-0.5', 'collisionHz-2']) {
  const scenario = source.records.find((row) => row.name === name);
  if (!scenario) throw new Error(`Missing declared case: ${name}`);
  const reference = simulateFuelCentrifuge(scenario.config),
    levels = [];
  for (const [cells, steps] of [
    [64, 32768],
    [128, 32768],
    [256, 32768],
    [256, 8192],
    [256, 16384],
  ]) {
    const start = performance.now(),
      result = simulateFuelTransport(reference, { cells, steps }),
      end = result.snapshots.at(-1)!;
    const c = scenario.config,
      neutral = (c.pressurePa * Math.PI * c.radiusM ** 2 * c.lengthM) / (1.380649e-23 * c.gasK);
    const level = {
      cells,
      steps,
      wallTimeMs: performance.now() - start,
      neutralRadS: end.neutralRadS,
      purity: end.collection.innerLightPurity!,
      recovery: end.collection.lightRecovery!,
      neutralProductAtomsPerS: (neutral * end.collection.innerFraction) / c.durationS,
      maxSpeciesResidual: result.maxBalanceError,
      maxAngularMomentumRelativeError: result.maxAngularMomentumRelativeError,
      maxEnergyRelativeError: result.maxEnergyRelativeError,
    };
    levels.push(level);
    console.log(name, cells, steps, level.wallTimeMs);
  }
  records.push({ name, config: scenario.config, levels });
}
const keys = ['neutralRadS', 'purity', 'recovery', 'neutralProductAtomsPerS'] as const;
const baseline = records[0];
const comparisons = records.slice(1).map((row) => {
  const contrasts = row.levels.map((level, i) =>
    Object.fromEntries(
      keys.map((key) => [key, (level[key] - baseline.levels[i][key]) / baseline.levels[i][key]]),
    ),
  );
  const outputs = keys.map((key) => {
    const fine = contrasts[2][key],
      spaceChanges = [
        Math.abs(contrasts[0][key] - contrasts[1][key]),
        Math.abs(contrasts[1][key] - fine),
      ];
    const timeChanges = [
      Math.abs(contrasts[3][key] - contrasts[4][key]),
      Math.abs(contrasts[4][key] - fine),
    ];
    const difference = (a: number, b: number) =>
      Math.abs(row.levels[a][key] - row.levels[b][key]) / Math.abs(row.levels[b][key]);
    const baselineDifference = (a: number, b: number) =>
      Math.abs(baseline.levels[a][key] - baseline.levels[b][key]) /
      Math.abs(baseline.levels[b][key]);
    return {
      key,
      finestContrast: fine,
      spaceChanges,
      timeChanges,
      spaceChangeDecreases: spaceChanges[1] <= spaceChanges[0],
      timeChangeDecreases: timeChanges[1] <= timeChanges[0],
      contrastScreenPassed:
        fine === 0
          ? null
          : spaceChanges[1] < 0.25 * Math.abs(fine) && timeChanges[1] < 0.25 * Math.abs(fine),
      absoluteOutputScreenPassed: [
        difference(1, 2),
        difference(4, 2),
        baselineDifference(1, 2),
        baselineDifference(4, 2),
      ].every((value) => value < 0.01),
    };
  });
  return { name: row.name, contrasts, outputs };
});
const record = {
  status: 'complete',
  qualified: false,
  appIntegrationAllowed: false,
  gitCommit: execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim(),
  runtimeVersions: process.versions,
  priorCampaignSHA256: sha(prior),
  sourceSHA256,
  records,
  comparisons,
  numericalContrastScreensPassed: comparisons.every((row) =>
    row.outputs.every(
      (output) => output.contrastScreenPassed === true && output.absoluteOutputScreenPassed,
    ),
  ),
  speciesBalanceScreenPassed: records.every((row) =>
    row.levels.every((level) => level.maxSpeciesResidual < 1e-10),
  ),
  scope:
    'Separate numerical refinement of matched-resolution contrasts in a prescribed fixed-temperature model. No experimental or discharge qualification.',
};
writeFileSync(resolve(output, 'campaign.json'), JSON.stringify(record, null, 2) + '\n');
console.log(
  JSON.stringify(
    {
      numericalContrastScreensPassed: record.numericalContrastScreensPassed,
      speciesBalanceScreenPassed: record.speciesBalanceScreenPassed,
      comparisons,
    },
    null,
    2,
  ),
);
