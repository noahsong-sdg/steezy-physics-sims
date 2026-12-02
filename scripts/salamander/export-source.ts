import { writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { DEFAULT_FUSION_BEAM, simulateFusionBeam } from '../../src/fusion-reactor.js';
import { DEFAULT_COUPLED_TARGET } from '../../src/coupled-target.js';
import { E_CHARGE } from '../../src/physics.js';

const intervals = Number(process.argv[3] ?? 400);
const frozen = process.argv[4] ? JSON.parse(readFileSync(process.argv[4], 'utf8')) : null;
if (frozen && (!frozen.beam || !frozen.target))
  throw Error('Supply frozen beam and target inputs.');
const beam = {
  ...DEFAULT_FUSION_BEAM,
  stoppingModel: 'geant4-bragg' as const,
  materialColumnM2: 1e21,
  targetColumnM2: 1e21,
  ...frozen?.beam,
  intervals,
};
const result = simulateFusionBeam(beam),
  target = { ...DEFAULT_COUPLED_TARGET, ...frozen?.target };
const bins = result.profiles.slice(1).map((right, i) => {
  const left = result.profiles[i],
    probability = right.fusionProbability - left.fusionProbability;
  const tau = Math.log(left.survivingFraction / right.survivingFraction);
  const mean = tau < 1e-3 ? 0.5 - tau / 12 + tau ** 3 / 720 : 1 / tau - 1 / Math.expm1(tau);
  const reactionEnergy = left.energyKeV - (left.energyKeV - right.energyKeV) * mean;
  const stopping =
    (left.energyKeV - right.energyKeV) *
    left.survivingFraction *
    (tau === 0 ? 1 : -Math.expm1(-tau) / tau);
  const alpha = probability * (3520 + 0.44 * reactionEnergy) * beam.alphaDepositedFraction;
  return {
    z0M: left.depthFraction * target.filmThicknessM,
    z1M: right.depthFraction * target.filmThicknessM,
    probability,
    chargedHeatW: 1000 * beam.beamCurrentA * (stopping + alpha),
    energyEV: 1000 * (14080 + 0.56 * reactionEnergy),
  };
});
const neutronPower =
  (bins.reduce((s, b) => s + b.probability * b.energyEV * E_CHARGE, 0) * beam.beamCurrentA) /
  E_CHARGE;
if (Math.abs(neutronPower / result.neutronPowerW - 1) > 1e-10)
  throw Error('Source energy does not close.');
if (Math.abs(bins.reduce((s, b) => s + b.chargedHeatW, 0) / result.targetLayerHeatW - 1) > 1e-10)
  throw Error('Charged-particle heat does not close.');
const sources = [
  'fusion-reactor.ts',
  'coupled-target.ts',
  'deuteron-stopping.ts',
  'target-material.ts',
  'physics.ts',
];
writeFileSync(
  process.argv[2],
  JSON.stringify(
    {
      beam,
      target,
      result,
      bins,
      sourceEVJ: E_CHARGE,
      radiusM: Math.sqrt(beam.beamAreaM2 / Math.PI),
      formulaDensityPerM3: beam.materialColumnM2 / target.filmThicknessM,
      hashes: Object.fromEntries(
        sources.map((f) => [
          f,
          createHash('sha256')
            .update(readFileSync(new URL('../../src/' + f, import.meta.url)))
            .digest('hex'),
        ]),
      ),
    },
    null,
    2,
  ) + '\n',
);
