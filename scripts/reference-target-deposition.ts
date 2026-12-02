/** Recompute deposited powers at fixed retained compositions with energy-coordinate quadrature. */
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { depositionCell } from './references/deposition.js';
import { stoppingForComposition } from '../src/target-material.js';
import { dtCrossSectionM2, type FusionBeamConfig } from '../src/fusion-reactor.js';
import { type CoupledTargetConfig } from '../src/coupled-target.js';
import { E_CHARGE } from '../src/physics.js';
import { DEUTERON_STOPPING_PROVENANCE } from '../src/deuteron-stopping.js';

interface DepositionSource {
  model: string;
  schemaVersion: string;
  radiation: unknown;
  config: CoupledTargetConfig;
  source: FusionBeamConfig;
  history: {
    timeS: number;
    beamOn: boolean;
    tritiumFraction: number[];
    deuteriumFraction: number[];
    vacancyFraction: number[];
    cellDepositedPowerW: number[];
  }[];
}

export function referenceDeposition(input: DepositionSource, intervals: number) {
  const { config: c, source: beam, history } = input,
    n = c.depthCells;
  if (
    input.model !== 'coupled-depth-target-scenario' ||
    input.schemaVersion !== 'target-engineering-input-v1' ||
    input.radiation !== null ||
    beam.stoppingModel !== 'geant4-bragg'
  )
    throw new RangeError(
      'Use a depth-resolved engineering source without transported radiation deposition.',
    );
  if (!Number.isInteger(intervals) || intervals < 2 || intervals > 1024 || intervals % 2)
    throw new RangeError('Supply an even quadrature interval count from 2 to 1024.');
  if (
    !Number.isInteger(n) ||
    n < 2 ||
    n > 32 ||
    !Number.isInteger(c.backingCells) ||
    c.backingCells < 1 ||
    c.backingCells > 64 ||
    ![
      beam.materialColumnM2,
      beam.beamEnergyKeV,
      beam.beamCurrentA,
      beam.alphaDepositedFraction,
      c.filmThicknessM,
      c.filmConductivityWMK,
      c.backingThicknessM,
      c.backingConductivityWMK,
      c.contactResistanceM2KPerW,
    ].every((v) => typeof v === 'number' && Number.isFinite(v)) ||
    beam.materialColumnM2! <= 0 ||
    beam.beamEnergyKeV <= DEUTERON_STOPPING_PROVENANCE.minimumEnergyKeV ||
    beam.beamEnergyKeV > 500 ||
    beam.beamCurrentA < 0 ||
    beam.alphaDepositedFraction < 0 ||
    beam.alphaDepositedFraction > 1 ||
    [c.filmThicknessM, c.filmConductivityWMK, c.backingThicknessM, c.backingConductivityWMK].some(
      (v) => v <= 0,
    ) ||
    c.contactResistanceM2KPerW < 0
  )
    throw new RangeError('Supply finite physical material, beam, and mesh inputs.');
  if (
    !Array.isArray(history) ||
    history.length < 2 ||
    history[0].timeS !== 0 ||
    history.some((h, i) => !Number.isFinite(h.timeS) || (i > 0 && h.timeS <= history[i - 1].timeS))
  )
    throw new RangeError('Supply increasing retained source times from zero.');
  const left = c.filmThicknessM / n / (2 * c.filmConductivityWMK) + c.contactResistanceM2KPerW;
  const right = c.backingThicknessM / c.backingCells ** 2 / (2 * c.backingConductivityWMK);
  // The same massless interface convention isolates the integration comparison.
  const leftFraction = right / (left + right),
    powerFactor = beam.beamCurrentA * 1000;
  let maxEnergyResidualKeV = 0;
  const rows = history.map((h) => {
    if (
      typeof h.beamOn !== 'boolean' ||
      [h.tritiumFraction, h.deuteriumFraction, h.vacancyFraction].some(
        (a) => !Array.isArray(a) || a.length !== n,
      ) ||
      !Array.isArray(h.cellDepositedPowerW) ||
      h.cellDepositedPowerW.length !== n + c.backingCells
    )
      throw new RangeError(
        'The retained source needs complete composition and depth-power fields.',
      );
    const composition = h.tritiumFraction.map((t, i) => {
      const d = h.deuteriumFraction[i],
        v = h.vacancyFraction[i],
        total = t + d + v;
      if (
        ![t, d, v, total].every((x) => Number.isFinite(x) && x >= 0) ||
        total === 0 ||
        Math.abs(total - 1) > 64 * Number.EPSILON * n
      )
        throw new RangeError('The retained composition exceeds the packing roundoff bound.');
      const occupied = t + d,
        hydrogen = occupied / total,
        tritium = occupied === 0 ? 0 : hydrogen * (t / occupied);
      return { tritiumFraction: tritium, deuteriumFraction: hydrogen - tritium };
    });
    const powers = Array<number>(n + c.backingCells).fill(0),
      reactions = Array<number>(n).fill(0);
    let energy = beam.beamEnergyKeV,
      survival = 1,
      neutron = 0,
      alphaEscape = 0,
      residual = 0;
    if (h.beamOn)
      for (let i = 0; i < n; i++) {
        const cell = depositionCell({
          energyKeV: energy,
          columnM2: beam.materialColumnM2! / n,
          tritiumFraction: h.tritiumFraction[i],
          minimumEnergyKeV: DEUTERON_STOPPING_PROVENANCE.minimumEnergyKeV,
          intervals,
          stopping: (e) => stoppingForComposition(e, composition[i]).totalKeVM2,
          crossSection: (e) => dtCrossSectionM2(0.6 * e),
        });
        const reacted = survival * cell.reactionProbability,
          reactionEnergy = survival * cell.reactionEnergyKeV;
        const alpha = 0.2 * 17600 * reacted + 0.44 * reactionEnergy;
        powers[i] =
          (survival * cell.stoppingHeatKeV + beam.alphaDepositedFraction * alpha) * powerFactor;
        reactions[i] = (reacted * beam.beamCurrentA) / E_CHARGE;
        neutron += 0.8 * 17600 * reacted + 0.56 * reactionEnergy;
        alphaEscape += (1 - beam.alphaDepositedFraction) * alpha;
        residual += survival * cell.beamEnergyResidualKeV;
        survival *= cell.survivingFraction;
        energy = cell.exitEnergyKeV;
      }
    if (h.beamOn) {
      powers[n - 1] += survival * energy * leftFraction * powerFactor;
      powers[n] += survival * energy * (1 - leftFraction) * powerFactor;
    }
    maxEnergyResidualKeV = Math.max(maxEnergyResidualKeV, Math.abs(residual));
    if (![...powers, ...reactions, neutron, alphaEscape, residual].every(Number.isFinite))
      throw new RangeError('Reference outputs must be finite.');
    return {
      timeS: h.timeS,
      cellDepositedPowerW: powers,
      cellNeutronRateS: reactions,
      neutronPowerW: neutron * powerFactor,
      escapingAlphaPowerW: alphaEscape * powerFactor,
      beamEnergyResidualKeV: residual,
    };
  });
  return {
    config: c,
    source: beam,
    history: rows,
    reference: {
      method: 'energy-coordinate composite Simpson quadrature',
      intervals,
      maxEnergyResidualKeV,
      scope:
        'Fixed retained compositions. Shared atomic stopping and reaction fits. No evolution, compound validation, or neutron/photon return deposition.',
    },
  };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [input, output, count] = process.argv.slice(2);
  if (!input || !output || existsSync(output))
    throw new Error('Supply an engineering input, a fresh output, and quadrature intervals.');
  const bytes = readFileSync(input),
    result = referenceDeposition(JSON.parse(bytes.toString()), Number(count));
  const sha = (bytes: Buffer) => createHash('sha256').update(bytes).digest('hex');
  const paths = [
    'scripts/reference-target-deposition.ts',
    'scripts/references/deposition.ts',
    'src/deuteron-stopping.ts',
    'src/target-material.ts',
    'src/fusion-reactor.ts',
    'src/physics.ts',
  ];
  writeFileSync(
    output,
    JSON.stringify(
      {
        ...result,
        qualified: false,
        appIntegrationAllowed: false,
        inputSHA256: sha(bytes),
        sourceSHA256: Object.fromEntries(paths.map((p) => [p, sha(readFileSync(p))])),
      },
      null,
      2,
    ) + '\n',
  );
  console.log(
    `Recomputed ${result.history.length} retained source states with ${count} quadrature intervals.`,
  );
}
