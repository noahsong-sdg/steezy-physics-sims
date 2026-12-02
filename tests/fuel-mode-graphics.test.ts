import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { DEFAULT_FUEL_CENTRIFUGE, simulateFuelCentrifuge } from '../src/fuel-centrifuge.js';
import { simulateFuelTransport, sampleFuelTransport } from '../src/fuel-transport.js';
import { createFuelMotion } from '../src/fuel-motion.js';

function fixture(overrides = {}) {
  const r = simulateFuelCentrifuge({ ...DEFAULT_FUEL_CENTRIFUGE, ...overrides });
  return { ...r, transport: simulateFuelTransport(r, { cells: 32, steps: 128 }) };
}
function close(a: number, b: number) {
  assert.ok(Math.abs(a - b) < 1e-9 * Math.max(1, Math.abs(b)), `${a} != ${b}`);
}
function release(group: THREE.Group) {
  group.traverse((node) => {
    if ('geometry' in node) (node.geometry as THREE.BufferGeometry).dispose();
    if ('material' in node) {
      const m = node.material as THREE.Material | THREE.Material[];
      for (const material of Array.isArray(m) ? m : [m]) material.dispose();
    }
  });
}

test('all four modes expose different, correctly scoped diagnostic geometry', () => {
  const result = fixture(),
    motion = createFuelMotion(result),
    before = JSON.stringify(result);
  try {
    const rotation = motion.group.getObjectByName('Resolved bulk rotation')!,
      migration = motion.group.getObjectByName('Population-shell displacement')!,
      flow = motion.group.getObjectByName('Reference throughput routes')!;
    for (const mode of ['equilibrium', 'transport', 'spin', 'flow'] as const) {
      motion.update(0.2, mode);
      assert.equal(rotation.visible, true);
      assert.equal(migration.visible, mode === 'transport');
      assert.equal(flow.visible, mode === 'flow');
      for (const packet of motion.group.children.filter(
        (n) => n.name === 'Schematic throughput packets',
      ))
        assert.equal(packet.visible, mode === 'flow');
    }
    motion.update(0.2, 'equilibrium');
    assert.equal(motion.group.getObjectByName('Ion rotation arrow')!.visible, true);
    motion.group.getObjectByName('Gas mode diagnostics')!.traverse((node) => {
      if (node instanceof THREE.Mesh || node instanceof THREE.Line) {
        assert.equal(node.renderOrder, 3);
        for (const material of [node.material].flat()) {
          assert.equal(material.depthTest, false);
          assert.equal(material.depthWrite, false);
          assert.equal(material.transparent, true);
        }
      }
    });
    motion.group.traverse((node) => {
      if (node instanceof THREE.Points && node.name !== 'Schematic throughput packets')
        for (const material of [node.material].flat())
          assert.equal(material.depthTest, true, 'particle depth still conveys the chamber volume');
    });
    assert.equal(JSON.stringify(result), before, 'graphics never alter accepted physics');
  } finally {
    release(motion.group);
  }
});

test('rotation arrows use accepted phases and a shared physical exposure, including rewind and rest', () => {
  const result = fixture(),
    motion = createFuelMotion(result);
  try {
    for (const t of [1e-6, 0.01, 0.13, 0, 0.2]) {
      const sampled = sampleFuelTransport(result.transport, t),
        state = motion.update(t, 'spin'),
        exposure = Math.min(t, 0.5 * state.secondsPerScreenSecond),
        before = sampleFuelTransport(result.transport, t - exposure);
      for (const [name, speed, phase] of [
        ['Ion', sampled.ionRadS, sampled.ionPhaseRad],
        ['Neutral', sampled.neutralRadS, sampled.neutralPhaseRad],
      ] as const) {
        const rotor = motion.group.getObjectByName(`${name} rotation arrow`)!;
        close(rotor.userData.angularSpeedRadS, speed);
        close(rotor.rotation.z, phase % (2 * Math.PI));
        close(rotor.userData.exposureS, exposure);
        assert.equal(rotor.visible, speed !== 0);
        const arc = rotor.children[0] as THREE.Mesh<THREE.BufferGeometry>,
          a = arc.geometry.getAttribute('position');
        const last = a.count - 2,
          angle = Math.atan2(a.getY(last), a.getX(last)),
          displacement = phase - (name === 'Ion' ? before.ionPhaseRad : before.neutralPhaseRad);
        assert.ok(
          Math.abs(angle + displacement) < 2e-7,
          'float32 arc matches integrated physical angular exposure',
        );
      }
    }
  } finally {
    release(motion.group);
  }
});

test('radial arrows end at independently integrated finite-volume population quantiles, without displacement exaggeration', () => {
  const result = fixture(),
    motion = createFuelMotion(result),
    R = result.config.radiusM;
  try {
    for (const time of [0, 0.25, 0.8]) {
      motion.update(time, 'transport');
      const snapshot = sampleFuelTransport(result.transport, time);
      for (const arrow of motion.group.getObjectByName('Population-shell displacement')!.children) {
        const { species, probability, startRadiusM, endRadiusM, displacementM } =
          arrow.userData as {
            species: number;
            probability: number;
            startRadiusM: number;
            endRadiusM: number;
            displacementM: number;
          };
        const masses = species ? snapshot.heavyMass : snapshot.lightMass;
        const integral = (y: number) =>
          masses.reduce(
            (sum, m, i) => sum + m * Math.max(0, Math.min(1, y * masses.length - i)),
            0,
          );
        let lo = 0,
          hi = 1;
        for (let i = 0; i < 60; i++) {
          const mid = (lo + hi) / 2;
          if (integral(mid) < probability) lo = mid;
          else hi = mid;
        }
        close(startRadiusM, R * Math.sqrt(probability));
        close(endRadiusM, R * Math.sqrt((lo + hi) / 2));
        close(displacementM, endRadiusM - startRadiusM);
        if (time === 0) assert.equal(arrow.visible, false);
      }
    }
  } finally {
    release(motion.group);
  }
});

test('zero drive and pure species leave finite geometry and no fabricated rotational or absent-species arrows', () => {
  for (const lightFraction of [0, 1]) {
    const result = fixture({ currentA: 0, lightFraction }),
      motion = createFuelMotion(result);
    try {
      for (const mode of ['spin', 'transport', 'flow', 'equilibrium'] as const) {
        motion.update(0.3, mode);
        for (const child of motion.group.getObjectByName('Resolved bulk rotation')!.children)
          assert.equal(child.visible, false);
        motion.group.traverse((node) => {
          if ('geometry' in node)
            for (const v of (node.geometry as THREE.BufferGeometry).getAttribute('position').array)
              assert.ok(Number.isFinite(v));
        });
      }
      motion.update(0.3, 'transport');
      for (const arrow of motion.group.getObjectByName('Population-shell displacement')!.children)
        assert.equal(arrow.visible, false);
    } finally {
      release(motion.group);
    }
  }
});

test('species focus dims the corresponding shell arrows and survives mode changes', () => {
  const motion = createFuelMotion(fixture());
  try {
    for (const species of ['light', 'heavy', 'all'] as const) {
      motion.setSpecies(species);
      motion.update(0.3, 'transport');
      motion.update(0.3, 'flow');
      motion.update(0.3, 'transport');
      for (const arrow of motion.group.getObjectByName('Population-shell displacement')!
        .children as THREE.ArrowHelper[]) {
        const selected =
          species === 'all' || arrow.userData.species === (species === 'light' ? 0 : 1);
        for (const material of [arrow.line.material, arrow.cone.material].flat())
          close(material.opacity, selected ? 1 : 0.08);
      }
    }
  } finally {
    release(motion.group);
  }
});

test('fast views rotate both populations on one bounded clock without changing physical phase or radial transport', () => {
  const result = fixture(),
    motion = createFuelMotion(result),
    once = createFuelMotion(result),
    before = JSON.stringify(result);
  try {
    for (const mode of ['transport', 'spin', 'flow'] as const) {
      const physicalClock = 0.125,
        rotationClock = 0.0001,
        time = 0.025;
      motion.update(time / 2, mode, physicalClock, rotationClock);
      const state = motion.update(time, mode, physicalClock, rotationClock);
      once.update(time, mode, physicalClock, rotationClock);
      const clouds = motion.group.children.filter((c) => c.userData.tracers),
        others = once.group.children.filter((c) => c.userData.tracers);
      for (const [i, cloud] of clouds.entries()) {
        const kind = cloud.userData.ion ? 'ion' : 'neutral';
        close(
          cloud.rotation.z,
          ((state.phases[kind] * rotationClock) / physicalClock) % (2 * Math.PI),
        );
        assert.ok(cloud.rotation.z > 0);
        close(cloud.rotation.z, others[i].rotation.z);
        assert.equal(cloud.children[1].visible, mode !== 'flow');
        assert.equal(
          motion.group.getObjectByName(
            cloud.userData.ion ? 'Ion rotation arrow' : 'Neutral rotation arrow',
          )!.visible,
          true,
        );
      }
      close(
        state.phases.ion,
        mode !== 'flow'
          ? sampleFuelTransport(result.transport, time).ionPhaseRad
          : result.samples.at(-1)!.ionRadS * time,
      );
      if (mode === 'transport') {
        const sample = sampleFuelTransport(result.transport, time);
        for (const cloud of clouds.filter((c) => !c.userData.ion)) {
          const a = (cloud.children[0] as THREE.Mesh).geometry.getAttribute('samplePosition'),
            cdf = cloud.userData.species ? sample.heavyCDF : sample.lightCDF;
          const y = (a.getX(0) ** 2 + a.getY(0) ** 2) / result.config.radiusM ** 2,
            j = Math.floor(y * (cdf.length - 1));
          assert.ok(
            Math.abs(cdf[j] + (cdf[j + 1] - cdf[j]) * (y * (cdf.length - 1) - j) - 0.5 / a.count) <
              1e-6,
          );
        }
      }
    }
    assert.equal(JSON.stringify(result), before);
  } finally {
    release(motion.group);
    release(once.group);
  }
});

test('transport trails follow the accepted history on the same slow rotation clock, with no motion before rest', () => {
  const result = fixture(),
    motion = createFuelMotion(result),
    R = result.config.radiusM;
  try {
    const time = 0.025,
      clock = 0.125,
      rotation = 0.0001,
      scale = rotation / clock;
    const state = motion.update(time, 'transport', clock, rotation);
    for (const cloud of motion.group.children.filter((c) => c.userData.tracers)) {
      const kind = cloud.userData.ion ? 'ion' : 'neutral',
        lines = cloud.children[1] as THREE.LineSegments;
      assert.equal(lines.visible, true);
      close(lines.userData.exposureS, time);
      const a = lines.geometry.getAttribute('position'),
        points = (cloud.children[0] as THREE.Mesh).geometry.getAttribute('samplePosition');
      const start = Math.atan2(a.getY(0), a.getX(0)),
        end = Math.atan2(a.getY(15), a.getX(15));
      close(end - start, state.phases[kind] * scale);
      close(a.getX(15), points.getX(0));
      close(a.getY(15), points.getY(0));
      if (!cloud.userData.ion)
        assert.ok(
          Math.abs(Math.hypot(a.getX(0), a.getY(0)) - R * Math.sqrt(0.5 / points.count)) < 1e-7,
        );
    }
    motion.update(0, 'transport', clock, rotation);
    for (const cloud of motion.group.children.filter((c) => c.userData.tracers))
      assert.equal(cloud.children[1].visible, false);
  } finally {
    release(motion.group);
  }
});

test('a faster throughput clock never speeds rotation above the physical angle or invents motion at rest', () => {
  const result = fixture(),
    motion = createFuelMotion(result);
  try {
    for (const mode of ['transport', 'flow'] as const) {
      const time = 0.01,
        state = motion.update(time, mode, 1e-6, 0.001);
      for (const cloud of motion.group.children.filter((c) => c.userData.tracers)) {
        const kind = cloud.userData.ion ? 'ion' : 'neutral';
        assert.equal(cloud.userData.rotationPhaseScale, 1);
        close(cloud.rotation.z, state.phases[kind] % (2 * Math.PI));
      }
    }
    motion.update(0, 'transport', 0.125, 0.0001);
    for (const cloud of motion.group.children.filter((c) => c.userData.tracers)) {
      assert.equal(cloud.rotation.z, 0);
      assert.equal(cloud.children[1].visible, false);
    }
  } finally {
    release(motion.group);
  }
});
