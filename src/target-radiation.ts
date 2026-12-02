import data from '../web-assets/marathon-reference/salamander-beam-target.json' with { type: 'json' };
import type { FusionBeamConfig } from './fusion-reactor.js';
import type { CoupledTargetConfig } from './coupled-target.js';

export type RadiationBacking = 'copper' | 'stainless316';
const sum = (v: readonly number[]) => v.reduce((a, b) => a + b, 0);
const same = (a: number, b: number) =>
  a === b || Math.abs(a - b) <= 32 * Number.EPSILON * Math.abs(b);

/** Integrated power is transferred by interval overlap, without creating heat. */
export function rebinRadiationPower(
  profile: { edgesM: readonly number[]; resolvedW: readonly number[] },
  edges: readonly number[],
) {
  const old = profile.edgesM,
    power = profile.resolvedW;
  if (
    old.length !== power.length + 1 ||
    edges.length < 2 ||
    power.some((v) => !Number.isFinite(v) || v < 0) ||
    [old, edges].some((e) => e.some((v, i) => !Number.isFinite(v) || (i > 0 && v <= e[i - 1]))) ||
    !same(edges[0], old[0]) ||
    !same(edges.at(-1)!, old.at(-1)!)
  )
    throw new RangeError(
      'Radiation heating needs matching finite depth intervals and nonnegative integrated power.',
    );
  return edges
    .slice(1)
    .map((end, i) =>
      sum(
        power.map(
          (p, j) =>
            (p * Math.max(0, Math.min(end, old[j + 1]) - Math.max(edges[i], old[j]))) /
            (old[j + 1] - old[j]),
        ),
      ),
    );
}

/** This cold, fixed-source response is valid only for the verified case. */
export function frozenTargetRadiation(
  beam: FusionBeamConfig,
  c: CoupledTargetConfig,
  edges: readonly number[],
) {
  if (c.radiationBacking === undefined) return null;
  const recorded = data.cases.find((v) => v.id === c.radiationBacking);
  if (!recorded || !data.qualified || data.schemaVersion !== 1)
    throw new RangeError('Select a verified copper or stainless316 radiation case.');
  const keys = [
    'beamEnergyKeV',
    'beamCurrentA',
    'beamAreaM2',
    'materialColumnM2',
    'targetColumnM2',
    'exposureS',
    'alphaDepositedFraction',
  ] as const;
  if (
    beam.stoppingModel !== 'geant4-bragg' ||
    keys.some((key) => !same(beam[key]!, data.beam[key]))
  )
    throw new RangeError(
      'SALAMANDER heating requires the recorded 100 keV, 10 mA, 0.01 m², 1e21/m², fully loaded 10 s source.',
    );
  const numerics = new Set([
    'depthCells',
    'backingCells',
    'relativeTolerance',
    'absoluteTolerance',
    'maxStepS',
    'samples',
  ]);
  for (const [key, value] of Object.entries(data.thermal))
    if (!numerics.has(key) && !same(c[key as keyof CoupledTargetConfig] as number, value))
      throw new RangeError(
        `SALAMANDER heating requires the recorded thermal and closed-target coefficients (${key}).`,
      );
  const cellPowerW = rebinRadiationPower(recorded.nuclearProfile, edges),
    totalW = sum(cellPowerW);
  if (Math.abs(totalW - recorded.resolvedNuclearW) > 1e-11)
    throw new RangeError('The radiation profile does not match its recorded integral.');
  return {
    model: 'frozen-source-native-profile' as const,
    backing: c.radiationBacking,
    cellPowerW,
    totalW,
    sourceSensitivityBoundK: recorded.sourceSensitivityBoundK,
    sourceSHA256: data.provenance.evidenceSHA256['film-thermal-source.json'],
  };
}
