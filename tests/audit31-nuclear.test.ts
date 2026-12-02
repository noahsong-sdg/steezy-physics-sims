import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_FUSION_BEAM,
  DTCrossSectionDomainError,
  simulateFusionBeam,
} from '../src/fusion-reactor.js';
import { fusionPlaygroundData } from '../src/fusion-playground.js';
import { isotropicDiskReference } from '../src/neutron-geometry.js';

const close = (a: number, b: number, tolerance = 3e-12) =>
  assert.ok(Math.abs(a - b) <= tolerance * Math.max(Math.abs(b), 1e-300), `${a} vs ${b}`);
const qe = 1.602176634e-19;

test('independent two-body angular quadrature recovers the declared integer-mass product powers', () => {
  for (const energy of [20, 100, 500, 900]) {
    const source = simulateFusionBeam({
      ...DEFAULT_FUSION_BEAM,
      beamEnergyKeV: energy,
      stoppingFraction: 0,
      targetColumnM2: 1e27,
    });
    const incidentSpeed = Math.sqrt(energy),
      cmSpeed = (2 * incidentSpeed) / 5,
      cmAvailable = 17600 + energy - (5 * cmSpeed ** 2) / 2;
    const neutronSpeedCM = Math.sqrt((2 * cmAvailable * 4) / 5),
      alphaSpeedCM = neutronSpeedCM / 4;
    let neutronMean = 0,
      alphaMean = 0;
    for (let i = 0; i < 1000; i++) {
      const mu = -1 + (2 * i + 1) / 1000;
      neutronMean +=
        (neutronSpeedCM ** 2 + cmSpeed ** 2 + 2 * neutronSpeedCM * cmSpeed * mu) / 2000;
      alphaMean +=
        (4 * (alphaSpeedCM ** 2 + cmSpeed ** 2 - 2 * alphaSpeedCM * cmSpeed * mu)) / 2000;
    }
    close(source.neutronPowerW / source.neutronRateS / (1000 * qe), neutronMean);
    close(source.alphaPowerW / source.neutronRateS / (1000 * qe), alphaMean);
    close(neutronMean + alphaMean, 17600 + energy);
  }
});

test('zero-reactant and optically saturated limits preserve the full energy ledger', () => {
  const empty = simulateFusionBeam({
    ...DEFAULT_FUSION_BEAM,
    targetColumnM2: 0,
    stoppingFraction: 0.9,
  });
  assert.equal(empty.neutronRateS, 0);
  assert.equal(empty.fusionProbability, 0);
  close(empty.beamStoppingPowerW, 0.9 * empty.beamPowerW);
  close(empty.transmittedBeamPowerW, 0.1 * empty.beamPowerW);
  for (const intervals of [10, 400, 6400]) {
    const saturated = simulateFusionBeam({
      ...DEFAULT_FUSION_BEAM,
      stoppingFraction: 0,
      targetColumnM2: 1e35,
      intervals,
      alphaDepositedFraction: 0.37,
    });
    close(saturated.fusionProbability, 1);
    assert.equal(saturated.transmittedFraction, 0);
    close(saturated.neutronRateS, saturated.config.beamCurrentA / qe);
    close(saturated.nuclearPowerW, saturated.neutronRateS * 17.6e6 * qe);
    close(saturated.targetLayerHeatW, 0.37 * saturated.alphaPowerW);
    assert.ok(Math.abs(saturated.relativeEnergyResidual!) < 3e-14);
  }
});

test('high-loss valid selected source remains representable by its energy sensitivity view', () => {
  // 900 keV at 99.9% imposed loss ends at 0.9 keV lab = 0.54 keV CM,
  // so every stage of the selected slab remains within the sourced fit.
  const source = simulateFusionBeam({
    ...DEFAULT_FUSION_BEAM,
    beamEnergyKeV: 900,
    stoppingFraction: 0.999,
  });
  assert.ok(source.exitEnergyKeV > 0.5 / 0.6);
  const view = fusionPlaygroundData(source);
  assert.ok(view.curves[0].x.includes(900));
  assert.ok(view.excludedEnergiesKeV.includes(20));
  assert.ok(
    view.curves.every(
      (curve) => curve.x.length === curve.y.length && curve.y.every(Number.isFinite),
    ),
  );
  assert.throws(
    () =>
      simulateFusionBeam({ ...DEFAULT_FUSION_BEAM, beamEnergyKeV: 100, stoppingFraction: 0.999 }),
    DTCrossSectionDomainError,
  );
  source.config.acceleratorEfficiency = 0;
  assert.throws(
    () => fusionPlaygroundData(source),
    /positive area\/efficiency/,
    'unrelated invalid configuration must not be suppressed by scan-domain handling',
  );
});

test('finite disk interception matches independent plane-current quadrature and geometric similarity', () => {
  const n = 100000;
  for (const ratio of [0.1, 1, 10, 100]) {
    const distance = ratio,
      radius = 1,
      area = Math.PI,
      rate = 7e12;
    let integral = 0;
    for (let i = 0; i < n; i++) {
      const rho = (i + 0.5) / n;
      integral += (distance * rho) / (2 * (distance ** 2 + rho ** 2) ** 1.5) / n;
    }
    const a = isotropicDiskReference({
      neutronRateS: rate,
      distanceM: distance,
      sampleAreaM2: area,
    });
    close(a.interceptedFraction, integral, 1e-9);
    close(a.meanPlaneCurrentM2S * area, a.interceptedRateS);
    const b = isotropicDiskReference({
      neutronRateS: rate,
      distanceM: distance * 1e6,
      sampleAreaM2: area * 1e12,
    });
    close(b.interceptedFraction, a.interceptedFraction);
    close(b.meanPlaneCurrentM2S, a.meanPlaneCurrentM2S / 1e12);
  }
});
