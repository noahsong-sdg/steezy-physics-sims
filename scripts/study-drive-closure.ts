/** Run the declared fixed-temperature prescribed-coefficient screen. */
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve, relative } from 'node:path';
import { execFileSync } from 'node:child_process';
import {
  DEFAULT_FUEL_CENTRIFUGE,
  simulateFuelCentrifuge,
  type FuelConfig,
} from '../src/fuel-centrifuge.js';
import { simulateFuelTransport } from '../src/fuel-transport.js';
const output = resolve(process.argv[2] ?? 'output/graduate-drive-closure-20261129');
mkdirSync(output);
const sha = (path: string) => createHash('sha256').update(readFileSync(path)).digest('hex');
const files = [
  'scripts/study-drive-closure.ts',
  'docs/requirements/studies/S-01-SEPARATION.md',
  ...execFileSync('git', ['ls-files', 'src'], { encoding: 'utf8' }).trim().split('\n'),
];
const sourceSHA256 = Object.fromEntries(files.map((path) => [path, sha(path)]));
for (const file of files) {
  const target = resolve(output, 'source', file);
  mkdirSync(resolve(target, '..'), { recursive: true });
  writeFileSync(target, readFileSync(file));
}
const base: FuelConfig = {
  ...DEFAULT_FUEL_CENTRIFUGE,
  currentA: 0.03,
  durationS: 1,
  cutFraction: 0.65,
};
const cases: { name: string; config: FuelConfig }[] = [{ name: 'baseline', config: base }];
for (const key of ['conductivitySm', 'ionFraction', 'collisionHz'] as const)
  for (const factor of [0.5, 2])
    cases.push({ name: `${key}-${factor}`, config: { ...base, [key]: base[key] * factor } });
const records = [];
for (const scenario of cases) {
  const levels = [];
  for (const [cells, steps] of [
    [64, 512],
    [128, 1024],
  ]) {
    const start = performance.now(),
      reference = simulateFuelCentrifuge(scenario.config);
    const result = simulateFuelTransport(reference, { cells, steps }),
      end = result.snapshots.at(-1)!;
    const c = scenario.config,
      neutral = (c.pressurePa * Math.PI * c.radiusM ** 2 * c.lengthM) / (1.380649e-23 * c.gasK);
    const total = neutral / (1 - c.ionFraction),
      ions = total - neutral,
      x = c.lightFraction;
    const product = neutral * end.collection.innerFraction,
      tails = neutral - product;
    const productLight = product * end.collection.innerLightPurity!;
    const tailsLight = neutral * x - productLight,
      retainedIonLight = ions * x;
    const lightResidual = (productLight + tailsLight + retainedIonLight - total * x) / total;
    const heavyResidual =
      (product -
        productLight +
        (tails - tailsLight) +
        (ions - retainedIonLight) -
        total * (1 - x)) /
      total;
    levels.push({
      cells,
      steps,
      wallTimeMs: performance.now() - start,
      neutralRadS: end.neutralRadS,
      purity: end.collection.innerLightPurity!,
      recovery: end.collection.lightRecovery!,
      neutralProductAtomsPerS: product / c.durationS,
      referenceOhmicW: reference.mechanics.ohmicW,
      neutralInventory: neutral,
      retainedIonInventory: ions,
      normalizedSpeciesResidual: Math.max(
        Math.abs(lightResidual),
        Math.abs(heavyResidual),
        result.maxBalanceError,
      ),
      maxAngularMomentumRelativeError: result.maxAngularMomentumRelativeError,
      maxEnergyRelativeError: result.maxEnergyRelativeError,
    });
  }
  const [coarse, fine] = levels;
  const relativeChanges = Object.fromEntries(
    (['neutralRadS', 'purity', 'recovery', 'neutralProductAtomsPerS'] as const).map((key) => [
      key,
      fine[key] === 0 ? null : Math.abs(coarse[key] - fine[key]) / Math.abs(fine[key]),
    ]),
  );
  records.push({
    name: scenario.name,
    config: scenario.config,
    levels,
    relativeChanges,
    jointResolutionScreenPassed: Object.values(relativeChanges).every(
      (value) => value !== null && value < 0.01,
    ),
    speciesBalanceScreenPassed: levels.every((level) => level.normalizedSpeciesResidual < 1e-10),
  });
}
const baseline = records[0].levels[1];
const conductivityChecks = records
  .filter((row) => row.name.startsWith('conductivitySm'))
  .map((row) => {
    const fine = row.levels[1],
      factor = row.config.conductivitySm / base.conductivitySm;
    const unchanged = (
      ['neutralRadS', 'purity', 'recovery', 'neutralProductAtomsPerS'] as const
    ).every((key) => Math.abs(fine[key] - baseline[key]) <= 1e-12 * Math.abs(baseline[key]));
    const powerCheck =
      Math.abs(fine.referenceOhmicW * factor - baseline.referenceOhmicW) <=
      1e-12 * baseline.referenceOhmicW;
    return {
      case: row.name,
      mechanicalOutputsUnchanged: unchanged,
      inverseOhmicPowerCheckPassed: powerCheck,
    };
  });
const result = {
  status: 'complete',
  qualified: false,
  appIntegrationAllowed: false,
  gitCommit: execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim(),
  sourceSHA256,
  dependencyPathChecksPassed: conductivityChecks.every(
    (row) => row.mechanicalOutputsUnchanged && row.inverseOhmicPowerCheckPassed,
  ),
  conductivityChecks,
  records,
  scope:
    'Exploratory prescribed-coefficient screen. Joint refinement only; not separate convergence, physical uncertainty, continuous throughput, or a closed discharge.',
};
writeFileSync(resolve(output, 'campaign.json'), JSON.stringify(result, null, 2) + '\n');
console.log(
  JSON.stringify(
    {
      output: relative(process.cwd(), output),
      dependencyPathChecksPassed: result.dependencyPathChecksPassed,
      records: records.map((row) => ({
        name: row.name,
        jointResolutionScreenPassed: row.jointResolutionScreenPassed,
        speciesBalanceScreenPassed: row.speciesBalanceScreenPassed,
        relativeChanges: row.relativeChanges,
      })),
    },
    null,
    2,
  ),
);
