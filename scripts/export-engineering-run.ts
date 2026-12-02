/** Create depth-resolved thermal forcing from a completed run or frozen inputs. */
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { createHash } from 'node:crypto';
import {
  DEFAULT_COUPLED_TARGET,
  simulateCoupledTarget,
  targetConductionConfig,
} from '../src/coupled-target.js';
import { producingCode } from '../src/producing-code.js';

const [input, output, casePath, resolutionPath] = process.argv.slice(2);
if (!input || !output || existsSync(output))
  throw new Error('Supply an input JSON and a fresh output JSON.');
const bytes = readFileSync(input),
  data = JSON.parse(bytes.toString());
const source = data.source ?? data.beam;
if (!source) throw new Error('Supply a completed target run or frozen beam/target input.');
const retained = Array.isArray(data.history);
const scenario = casePath ? JSON.parse(readFileSync(casePath, 'utf8')) : null;
if (retained && scenario?.targetOverrides)
  throw new Error('Recalculate frozen inputs to change backing properties.');
const resolution = resolutionPath ? JSON.parse(readFileSync(resolutionPath, 'utf8')) : {};
if (
  resolutionPath &&
  (retained ||
    !resolution ||
    Array.isArray(resolution) ||
    typeof resolution !== 'object' ||
    Object.keys(resolution).some((key) => !['depthCells', 'backingCells', 'samples'].includes(key)))
)
  throw new Error(
    'Resolution input can change only depthCells, backingCells, and samples in a fresh calculation.',
  );
const result = retained
  ? data
  : simulateCoupledTarget(source, {
      ...DEFAULT_COUPLED_TARGET,
      ...data.target,
      ...scenario?.targetOverrides,
      backingCells: 32,
      samples: 160,
      ...resolution,
    });
if (
  !result.history.every((row: { cellDepositedPowerW?: number[] }) =>
    Array.isArray(row.cellDepositedPowerW),
  )
)
  throw new Error('Older runs lack depth power. Recalculate the run before engineering export.');
const payload = {
  ...result,
  source,
  schemaVersion: 'target-engineering-input-v1',
  producingCode: producingCode(result.producingCode),
  calculationMode: retained ? 'retained completed run' : 'new app scenario',
  thermalCells: targetConductionConfig(result.config).cells,
  caseSHA256: casePath ? createHash('sha256').update(readFileSync(casePath)).digest('hex') : null,
  inputSHA256: createHash('sha256').update(bytes).digest('hex'),
  ...(resolutionPath
    ? { resolutionSHA256: createHash('sha256').update(readFileSync(resolutionPath)).digest('hex') }
    : {}),
  conversionCodeSHA256: Object.fromEntries(
    [
      'src/coupled-target.ts',
      'src/target-conduction.ts',
      'src/target-material.ts',
      'src/target-isotopes.ts',
    ].map((path) => [path, createHash('sha256').update(readFileSync(path)).digest('hex')]),
  ),
};
mkdirSync(dirname(output), { recursive: true });
writeFileSync(output, JSON.stringify(payload, null, 2) + '\n');
console.log(`Exported ${result.history.length} samples with depth-resolved deposited power.`);
