/**
 * Bespoke live Three.js physics animation layers for the 6 SOTA beam-driven fusion
 * architectures (glTF Y-up frame: +X beamline, +Y up, +Z lateral; AXIS_Y = 1.850 m).
 */
import * as THREE from 'three';
import type {SotaId} from './sota-alternatives.js';

const SOTA_AXIS_Y = 1.85;

export interface SotaFxRig {
  readonly group: THREE.Group;
  update(simTime: number, dt: number): void;
  dispose(): void;
}

function glowTube(pts: THREE.Vector3[], radius: number, colorHex: number, opacity = 0.85) {
  const curve = new THREE.CatmullRomCurve3(pts);
  const geom = new THREE.TubeGeometry(curve, Math.max(18, pts.length * 4), radius, 10, false);
  const mat = new THREE.MeshBasicMaterial({
    color: colorHex,
    transparent: opacity < 1,
    opacity,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  return {mesh: new THREE.Mesh(geom, mat), curve};
}

function makeNeutronBurst(
  group: THREE.Group,
  origin: THREE.Vector3,
  count: number,
  maxR: number,
  anisoSin2 = false,
): {pulses: THREE.InstancedMesh; dirs: THREE.Vector3[]; origin: THREE.Vector3; maxR: number} {
  const dirs: THREE.Vector3[] = [];
  const lineMat = new THREE.LineBasicMaterial({
    color: anisoSin2 ? 0x4ade80 : 0x93c5fd,
    transparent: true,
    opacity: 0.62,
  });
  for (let i = 0; i < count; i++) {
    let d: THREE.Vector3;
    if (anisoSin2) {
      // Equatorial sin^2(theta) donut perpendicular to beam axis +X
      const phi = (Math.PI * 2 * i) / count + 0.12;
      const dx = (((i * 37) % 11) / 11 - 0.5) * 0.32;
      d = new THREE.Vector3(dx, Math.sin(phi), Math.cos(phi)).normalize();
    } else {
      const phi = Math.acos(1 - 2 * ((i + 0.5) / count));
      const theta = Math.PI * (1 + Math.sqrt(5)) * i;
      d = new THREE.Vector3(Math.sin(phi) * Math.cos(theta), Math.cos(phi), Math.sin(phi) * Math.sin(theta));
    }
    dirs.push(d);
    group.add(
      new THREE.Line(
        new THREE.BufferGeometry().setFromPoints([
          origin.clone(),
          origin.clone().addScaledVector(d, maxR),
        ]),
        lineMat,
      ),
    );
  }
  const pulses = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.022, 6, 6),
    new THREE.MeshBasicMaterial({
      color: anisoSin2 ? 0x86efac : 0xbae6fd,
      blending: THREE.AdditiveBlending,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
    }),
    count,
  );
  group.add(pulses);
  return {pulses, dirs, origin, maxR};
}

function disposeGroup(group: THREE.Group) {
  group.traverse(obj => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry) mesh.geometry.dispose();
    const mat = mesh.material;
    if (Array.isArray(mat)) mat.forEach(m => m.dispose());
    else if (mat) mat.dispose();
  });
}

export function createSotaFxRig(sotaId: SotaId): SotaFxRig {
  const group = new THREE.Group();
  const dummy = new THREE.Object3D();

  if (sotaId === 'gas-target') {
    const {mesh: core, curve: beamCurve} = glowTube(
      [new THREE.Vector3(-2.12, SOTA_AXIS_Y, 0), new THREE.Vector3(1.12, SOTA_AXIS_Y, 0)],
      0.015, 0x38bdf8, 0.92,
    );
    const {mesh: halo} = glowTube(
      [new THREE.Vector3(-2.12, SOTA_AXIS_Y, 0), new THREE.Vector3(1.12, SOTA_AXIS_Y, 0)],
      0.038, 0x0ea5e9, 0.24,
    );
    group.add(core, halo);

    const beamPulses = new THREE.InstancedMesh(
      new THREE.SphereGeometry(0.028, 8, 8),
      new THREE.MeshBasicMaterial({color: 0xe0f2fe, blending: THREE.AdditiveBlending, transparent: true, opacity: 0.9, depthWrite: false}),
      18,
    );
    group.add(beamPulses);

    // Supersonic vertical T2 Mach-3 Laval gas jet streaming top -> bottom across beam!
    const jetParticles = new THREE.InstancedMesh(
      new THREE.SphereGeometry(0.019, 6, 6),
      new THREE.MeshBasicMaterial({color: 0x818cf8, blending: THREE.AdditiveBlending, transparent: true, opacity: 0.85, depthWrite: false}),
      28,
    );
    group.add(jetParticles);

    // Extended 25 cm axial fusion emission cylinder (not a point source!)
    const zoneGlow = new THREE.Mesh(
      new THREE.CylinderGeometry(0.072, 0.072, 0.34, 16),
      new THREE.MeshBasicMaterial({color: 0x7dd3fc, transparent: true, opacity: 0.42, blending: THREE.AdditiveBlending, depthWrite: false}),
    );
    zoneGlow.rotation.z = Math.PI / 2;
    zoneGlow.position.set(0.70, SOTA_AXIS_Y, 0);
    group.add(zoneGlow);

    // Closed-loop T2 recirculation pulses returning from diffuser -> HX -> Laval top
    const recircCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.70, 1.33, 0),
      new THREE.Vector3(0.70, 1.12, 0.24),
      new THREE.Vector3(0.50, 0.78, 0.92),
      new THREE.Vector3(0.98, 0.96, 0.92),
      new THREE.Vector3(0.82, 2.47, 0.36),
      new THREE.Vector3(0.70, 2.41, 0),
    ], true);
    const recircPulses = new THREE.InstancedMesh(
      new THREE.SphereGeometry(0.032, 8, 8),
      new THREE.MeshBasicMaterial({color: 0xa78bfa, blending: THREE.AdditiveBlending, transparent: true, opacity: 0.85, depthWrite: false}),
      10,
    );
    group.add(recircPulses);

    const neutrons = makeNeutronBurst(group, new THREE.Vector3(0.70, SOTA_AXIS_Y, 0), 18, 0.82);

    return {
      group,
      update(simTime) {
        for (let i = 0; i < 18; i++) {
          beamCurve.getPointAt((simTime * 0.45 + i / 18) % 1, dummy.position);
          dummy.scale.set(1.5, 0.85, 0.85);
          dummy.rotation.set(0, 0, 0);
          dummy.updateMatrix();
          beamPulses.setMatrixAt(i, dummy.matrix);
        }
        beamPulses.instanceMatrix.needsUpdate = true;

        for (let i = 0; i < 28; i++) {
          const u = (simTime * 2.2 + i / 28) % 1;
          const lane = ((i % 7) - 3) * 0.032;
          const spread = 1 + u * 0.85;
          dummy.position.set(0.70 + lane * spread, SOTA_AXIS_Y + 0.24 - u * 0.50, (((i * 19) % 5) - 2) * 0.015);
          dummy.scale.set(0.75, 1.65, 0.75);
          dummy.updateMatrix();
          jetParticles.setMatrixAt(i, dummy.matrix);
        }
        jetParticles.instanceMatrix.needsUpdate = true;

        for (let i = 0; i < 10; i++) {
          recircCurve.getPointAt((simTime * 0.25 + i / 10) % 1, dummy.position);
          dummy.scale.setScalar(0.95);
          dummy.updateMatrix();
          recircPulses.setMatrixAt(i, dummy.matrix);
        }
        recircPulses.instanceMatrix.needsUpdate = true;

        zoneGlow.scale.setScalar(0.92 + 0.12 * Math.sin(simTime * 7));
        for (let i = 0; i < neutrons.dirs.length; i++) {
          const r = 0.08 + ((simTime * 1.35 + i * 0.17) % 1) * neutrons.maxR;
          dummy.position.copy(neutrons.origin).addScaledVector(neutrons.dirs[i], r);
          dummy.scale.setScalar(1.0 - r * 0.4);
          dummy.updateMatrix();
          neutrons.pulses.setMatrixAt(i, dummy.matrix);
        }
        neutrons.pulses.instanceMatrix.needsUpdate = true;
      },
      dispose: () => disposeGroup(group),
    };
  }

  if (sotaId === 'liquid-lit') {
    const {mesh: core, curve: beamCurve} = glowTube(
      [new THREE.Vector3(-2.05, SOTA_AXIS_Y, 0), new THREE.Vector3(0.05, SOTA_AXIS_Y, 0)],
      0.016, 0x38bdf8, 0.92,
    );
    const {mesh: halo} = glowTube(
      [new THREE.Vector3(-2.05, SOTA_AXIS_Y, 0), new THREE.Vector3(0.05, SOTA_AXIS_Y, 0)],
      0.042, 0x0ea5e9, 0.24,
    );
    group.add(core, halo);

    const beamPulses = new THREE.InstancedMesh(
      new THREE.SphereGeometry(0.030, 8, 8),
      new THREE.MeshBasicMaterial({color: 0xe0f2fe, blending: THREE.AdditiveBlending, transparent: true, opacity: 0.92, depthWrite: false}),
      16,
    );
    group.add(beamPulses);

    // High-speed 15-20 m/s curved flowing liquid-lithium curtain!
    const liStream = new THREE.InstancedMesh(
      new THREE.BoxGeometry(0.018, 0.095, 0.028),
      new THREE.MeshBasicMaterial({color: 0x2dd4bf, blending: THREE.AdditiveBlending, transparent: true, opacity: 0.85, depthWrite: false}),
      24,
    );
    group.add(liStream);

    // EM Lorentz-force liquid-metal loop pulses traveling quench -> EM pump -> HX -> nozzle
    const emCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.14, 0.74, 0.18),
      new THREE.Vector3(-0.68, 0.74, 0.78),
      new THREE.Vector3(0.14, 0.74, 0.78),
      new THREE.Vector3(0.56, 1.26, 0.74),
      new THREE.Vector3(0.08, 2.33, 0.32),
      new THREE.Vector3(-0.08, 2.33, 0.0),
    ], true);
    const emPulses = new THREE.InstancedMesh(
      new THREE.SphereGeometry(0.038, 8, 8),
      new THREE.MeshBasicMaterial({color: 0xf97316, blending: THREE.AdditiveBlending, transparent: true, opacity: 0.9, depthWrite: false}),
      12,
    );
    group.add(emPulses);

    const targetGlow = new THREE.Mesh(
      new THREE.SphereGeometry(0.15, 18, 18),
      new THREE.MeshBasicMaterial({color: 0x5eead4, transparent: true, opacity: 0.65, blending: THREE.AdditiveBlending, depthWrite: false}),
    );
    targetGlow.position.set(0.02, SOTA_AXIS_Y, 0);
    group.add(targetGlow);

    const neutrons = makeNeutronBurst(group, new THREE.Vector3(0.02, SOTA_AXIS_Y, 0), 20, 0.88);

    return {
      group,
      update(simTime) {
        for (let i = 0; i < 16; i++) {
          beamCurve.getPointAt((simTime * 0.52 + i / 16) % 1, dummy.position);
          dummy.scale.set(1.5, 0.9, 0.9);
          dummy.rotation.set(0, 0, 0);
          dummy.updateMatrix();
          beamPulses.setMatrixAt(i, dummy.matrix);
        }
        beamPulses.instanceMatrix.needsUpdate = true;

        for (let i = 0; i < 24; i++) {
          const u = (simTime * 2.5 + i / 24) % 1;
          const col = ((i % 6) - 2.5) * 0.036;
          const curveX = 0.02 + Math.sin(u * Math.PI) * 0.045;
          dummy.position.set(curveX, SOTA_AXIS_Y + 0.30 - u * 0.62, col);
          dummy.scale.setScalar(1.0);
          dummy.updateMatrix();
          liStream.setMatrixAt(i, dummy.matrix);
        }
        liStream.instanceMatrix.needsUpdate = true;

        for (let i = 0; i < 12; i++) {
          emCurve.getPointAt((simTime * 0.32 + i / 12) % 1, dummy.position);
          dummy.scale.setScalar(1.0);
          dummy.updateMatrix();
          emPulses.setMatrixAt(i, dummy.matrix);
        }
        emPulses.instanceMatrix.needsUpdate = true;

        targetGlow.scale.setScalar(0.92 + 0.14 * Math.sin(simTime * 9));
        for (let i = 0; i < neutrons.dirs.length; i++) {
          const r = 0.09 + ((simTime * 1.45 + i * 0.16) % 1) * neutrons.maxR;
          dummy.position.copy(neutrons.origin).addScaledVector(neutrons.dirs[i], r);
          dummy.scale.setScalar(1.0 - r * 0.38);
          dummy.updateMatrix();
          neutrons.pulses.setMatrixAt(i, dummy.matrix);
        }
        neutrons.pulses.instanceMatrix.needsUpdate = true;
      },
      dispose: () => disposeGroup(group),
    };
  }

  if (sotaId === 'rfq-linac') {
    const ecrisGlow = new THREE.Mesh(
      new THREE.SphereGeometry(0.11, 16, 16),
      new THREE.MeshBasicMaterial({color: 0xf43f8e, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false}),
    );
    ecrisGlow.position.set(-2.55, SOTA_AXIS_Y, 0);
    group.add(ecrisGlow);

    const {mesh: core, curve: beamCurve} = glowTube(
      [new THREE.Vector3(-2.55, SOTA_AXIS_Y, 0), new THREE.Vector3(2.82, SOTA_AXIS_Y, 0)],
      0.017, 0x38bdf8, 0.9,
    );
    const {mesh: halo} = glowTube(
      [new THREE.Vector3(-2.55, SOTA_AXIS_Y, 0), new THREE.Vector3(2.82, SOTA_AXIS_Y, 0)],
      0.044, 0x0ea5e9, 0.22,
    );
    group.add(core, halo);

    // High-current CW D+ micro-bunches accelerating cleanly along the 4-vane RFQ!
    const bunches = new THREE.InstancedMesh(
      new THREE.SphereGeometry(0.030, 8, 8),
      new THREE.MeshBasicMaterial({color: 0xe0f2fe, blending: THREE.AdditiveBlending, transparent: true, opacity: 0.94, depthWrite: false}),
      26,
    );
    group.add(bunches);

    // Oscillating RF standing-wave quadrupole field rings visible inside the cutaway copper vane cavity!
    const rfRings: THREE.Mesh[] = [];
    for (let k = 0; k < 8; k++) {
      const ringMesh = new THREE.Mesh(
        new THREE.TorusGeometry(0.095, 0.008, 8, 22),
        new THREE.MeshBasicMaterial({color: 0xfb923c, transparent: true, opacity: 0.65, blending: THREE.AdditiveBlending, depthWrite: false}),
      );
      ringMesh.rotation.y = Math.PI / 2;
      ringMesh.position.set(-0.62 + k * 0.105, SOTA_AXIS_Y, 0);
      rfRings.push(ringMesh);
      group.add(ringMesh);
    }

    // Twin MW RF waveguide power waves traveling from amplifier racks into RFQ couplers
    const wgPulses = new THREE.InstancedMesh(
      new THREE.TorusGeometry(0.055, 0.010, 8, 18),
      new THREE.MeshBasicMaterial({color: 0xf97316, blending: THREE.AdditiveBlending, transparent: true, opacity: 0.85, depthWrite: false}),
      8,
    );
    group.add(wgPulses);

    return {
      group,
      update(simTime) {
        ecrisGlow.scale.setScalar(0.90 + 0.12 * Math.sin(simTime * 11));
        for (let i = 0; i < 26; i++) {
          const rawU = (simTime * 0.36 + i / 26) % 1;
          const u = Math.pow(rawU, 0.78);
          beamCurve.getPointAt(u, dummy.position);
          dummy.rotation.set(0, 0, 0);
          dummy.scale.set(0.9 + u * 1.4, 0.85, 0.85);
          dummy.updateMatrix();
          bunches.setMatrixAt(i, dummy.matrix);
        }
        bunches.instanceMatrix.needsUpdate = true;

        for (let k = 0; k < rfRings.length; k++) {
          const phase = Math.sin(simTime * 10.0 + k * Math.PI);
          const s = 0.82 + 0.22 * phase;
          rfRings[k].scale.set(1, s, 2.0 - s); // Alternating quadrupole X/Y squeeze!
          (rfRings[k].material as THREE.MeshBasicMaterial).opacity = 0.38 + 0.45 * Math.abs(phase);
        }

        for (let i = 0; i < 8; i++) {
          const couplerX = i < 4 ? -0.26 : 0.82;
          const u = (simTime * 1.1 + (i % 4) / 4) % 1;
          dummy.position.set(couplerX, SOTA_AXIS_Y, 1.25 - u * 0.92);
          dummy.rotation.set(0, 0, 0);
          dummy.scale.setScalar(0.95);
          dummy.updateMatrix();
          wgPulses.setMatrixAt(i, dummy.matrix);
        }
        wgPulses.instanceMatrix.needsUpdate = true;
      },
      dispose: () => disposeGroup(group),
    };
  }

  if (sotaId === 'sic-hvps') {
    const ecrisGlow = new THREE.Mesh(
      new THREE.SphereGeometry(0.11, 16, 16),
      new THREE.MeshBasicMaterial({color: 0xf43f8e, transparent: true, opacity: 0.62, blending: THREE.AdditiveBlending, depthWrite: false}),
    );
    ecrisGlow.position.set(-0.82, SOTA_AXIS_Y, 0);
    group.add(ecrisGlow);

    const {mesh: core, curve: beamCurve} = glowTube(
      [new THREE.Vector3(-0.82, SOTA_AXIS_Y, 0), new THREE.Vector3(2.35, SOTA_AXIS_Y, 0)],
      0.015, 0x38bdf8, 0.9,
    );
    const {mesh: halo} = glowTube(
      [new THREE.Vector3(-0.82, SOTA_AXIS_Y, 0), new THREE.Vector3(2.35, SOTA_AXIS_Y, 0)],
      0.038, 0x0ea5e9, 0.22,
    );
    group.add(core, halo);

    const bunches = new THREE.InstancedMesh(
      new THREE.SphereGeometry(0.028, 8, 8),
      new THREE.MeshBasicMaterial({color: 0xe0f2fe, blending: THREE.AdditiveBlending, transparent: true, opacity: 0.92, depthWrite: false}),
      18,
    );
    group.add(bunches);

    // Rippling nested equipotential grading hoops visible inside the cutaway SF6 pressure dome!
    const hoops: THREE.Mesh[] = [];
    for (let k = 0; k < 7; k++) {
      const hoop = new THREE.Mesh(
        new THREE.TorusGeometry(0.26, 0.008, 8, 28),
        new THREE.MeshBasicMaterial({
          color: k < 3 ? 0xf97316 : k < 5 ? 0xfacc15 : 0x38bdf8,
          transparent: true,
          opacity: 0.55,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      );
      hoop.rotation.y = Math.PI / 2;
      hoop.position.set(-0.34 + k * 0.20, SOTA_AXIS_Y, 0);
      hoops.push(hoop);
      group.add(hoop);
    }

    // Ultra-fast 100 kHz green SiC MOSFET inverter pulses racing into the ceramic HV feedthrough
    const sicPulses = new THREE.InstancedMesh(
      new THREE.SphereGeometry(0.034, 8, 8),
      new THREE.MeshBasicMaterial({color: 0x34d399, blending: THREE.AdditiveBlending, transparent: true, opacity: 0.92, depthWrite: false}),
      8,
    );
    group.add(sicPulses);

    return {
      group,
      update(simTime) {
        ecrisGlow.scale.setScalar(0.92 + 0.10 * Math.sin(simTime * 10));
        for (let i = 0; i < 18; i++) {
          const u = Math.pow((simTime * 0.48 + i / 18) % 1, 0.8);
          beamCurve.getPointAt(u, dummy.position);
          dummy.rotation.set(0, 0, 0);
          dummy.scale.set(1.0 + u * 1.1, 0.85, 0.85);
          dummy.updateMatrix();
          bunches.setMatrixAt(i, dummy.matrix);
        }
        bunches.instanceMatrix.needsUpdate = true;

        for (let k = 0; k < hoops.length; k++) {
          const w = 0.5 + 0.5 * Math.sin(simTime * 6.0 - k * 0.75);
          hoops[k].scale.setScalar(0.97 + w * 0.07);
          (hoops[k].material as THREE.MeshBasicMaterial).opacity = 0.30 + w * 0.50;
        }

        for (let i = 0; i < 8; i++) {
          const u = (simTime * 1.8 + i / 8) % 1;
          dummy.position.set(-0.72, SOTA_AXIS_Y - 0.52, 1.44 - u * 1.44);
          dummy.scale.setScalar(0.95);
          dummy.updateMatrix();
          sicPulses.setMatrixAt(i, dummy.matrix);
        }
        sicPulses.instanceMatrix.needsUpdate = true;
      },
      dispose: () => disposeGroup(group),
    };
  }

  if (sotaId === 'halbach-pm') {
    const ecrisGlow = new THREE.Mesh(
      new THREE.SphereGeometry(0.105, 16, 16),
      new THREE.MeshBasicMaterial({color: 0xf43f8e, transparent: true, opacity: 0.65, blending: THREE.AdditiveBlending, depthWrite: false}),
    );
    ecrisGlow.position.set(-1.48, SOTA_AXIS_Y, 0);
    group.add(ecrisGlow);

    const {mesh: core, curve: beamCurve} = glowTube(
      [new THREE.Vector3(-1.48, SOTA_AXIS_Y, 0), new THREE.Vector3(2.08, SOTA_AXIS_Y, 0)],
      0.015, 0x38bdf8, 0.9,
    );
    const {mesh: halo} = glowTube(
      [new THREE.Vector3(-1.48, SOTA_AXIS_Y, 0), new THREE.Vector3(2.08, SOTA_AXIS_Y, 0)],
      0.038, 0x0ea5e9, 0.22,
    );
    group.add(core, halo);

    // Molecular D2+ dump ray peeling off in the permanent-magnet analyzer
    const {mesh: dumpMesh, curve: dumpCurve} = glowTube(
      [new THREE.Vector3(-0.62, SOTA_AXIS_Y, 0), new THREE.Vector3(-0.34, SOTA_AXIS_Y, -0.22)],
      0.011, 0xf59e0b, 0.88,
    );
    group.add(dumpMesh);

    // Halbach dipole/quadrupole magnetic flux streams weaving through zero-power SmCo5 rings
    const fluxPulses = new THREE.InstancedMesh(
      new THREE.SphereGeometry(0.018, 6, 6),
      new THREE.MeshBasicMaterial({color: 0x38bdf8, blending: THREE.AdditiveBlending, transparent: true, opacity: 0.78, depthWrite: false}),
      24,
    );
    group.add(fluxPulses);

    const bunches = new THREE.InstancedMesh(
      new THREE.SphereGeometry(0.028, 8, 8),
      new THREE.MeshBasicMaterial({color: 0xe0f2fe, blending: THREE.AdditiveBlending, transparent: true, opacity: 0.92, depthWrite: false}),
      18,
    );
    const dumpDots = new THREE.InstancedMesh(
      new THREE.SphereGeometry(0.022, 6, 6),
      new THREE.MeshBasicMaterial({color: 0xfbbf24, blending: THREE.AdditiveBlending, transparent: true, opacity: 0.9, depthWrite: false}),
      5,
    );
    group.add(bunches, dumpDots);

    return {
      group,
      update(simTime) {
        ecrisGlow.scale.setScalar(0.92 + 0.12 * Math.sin(simTime * 11));
        for (let i = 0; i < 18; i++) {
          const u = (simTime * 0.44 + i / 18) % 1;
          beamCurve.getPointAt(u, dummy.position);
          dummy.rotation.set(0, 0, 0);
          dummy.scale.set(1.3, 0.85, 0.85);
          dummy.updateMatrix();
          bunches.setMatrixAt(i, dummy.matrix);
        }
        bunches.instanceMatrix.needsUpdate = true;

        for (let i = 0; i < 5; i++) {
          dumpCurve.getPointAt((simTime * 0.55 + i / 5) % 1, dummy.position);
          dummy.scale.setScalar(0.95);
          dummy.updateMatrix();
          dumpDots.setMatrixAt(i, dummy.matrix);
        }
        dumpDots.instanceMatrix.needsUpdate = true;

        for (let i = 0; i < 24; i++) {
          const ringIdx = i % 4;
          const xCenter = ringIdx === 0 ? -1.48 : ringIdx === 1 ? 0.46 : ringIdx === 2 ? 1.02 : 1.58;
          const rad = ringIdx === 0 ? 0.245 : 0.155;
          const ang = (Math.floor(i / 4) * Math.PI) / 3 + simTime * 1.4;
          dummy.position.set(xCenter + Math.sin(simTime * 2.5 + i) * 0.08, SOTA_AXIS_Y + Math.cos(ang) * rad, Math.sin(ang) * rad);
          dummy.scale.setScalar(0.9);
          dummy.updateMatrix();
          fluxPulses.setMatrixAt(i, dummy.matrix);
        }
        fluxPulses.instanceMatrix.needsUpdate = true;
      },
      dispose: () => disposeGroup(group),
    };
  }

  // spin-polarized (2026 Frontier Nuclear Physics SOTA)
  const absGlow = new THREE.Mesh(
    new THREE.SphereGeometry(0.095, 16, 16),
    new THREE.MeshBasicMaterial({color: 0xf43f8e, transparent: true, opacity: 0.62, blending: THREE.AdditiveBlending, depthWrite: false}),
  );
  absGlow.position.set(-2.42, SOTA_AXIS_Y, 0);
  group.add(absGlow);

  const {mesh: core, curve: beamCurve} = glowTube(
    [new THREE.Vector3(-2.42, SOTA_AXIS_Y, 0), new THREE.Vector3(1.82, SOTA_AXIS_Y, 0)],
    0.015, 0x38bdf8, 0.9,
  );
  const {mesh: halo} = glowTube(
    [new THREE.Vector3(-2.42, SOTA_AXIS_Y, 0), new THREE.Vector3(1.82, SOTA_AXIS_Y, 0)],
    0.038, 0x0ea5e9, 0.22,
  );
  group.add(core, halo);

  // Spin-aligned D+ bunches carrying parallel golden nuclear spin arrows!
  const spinShafts = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.011, 0.011, 0.19, 8),
    new THREE.MeshBasicMaterial({color: 0xfbbf24, blending: THREE.AdditiveBlending, transparent: true, opacity: 0.94, depthWrite: false}),
    14,
  );
  const spinTips = new THREE.InstancedMesh(
    new THREE.ConeGeometry(0.026, 0.065, 8),
    new THREE.MeshBasicMaterial({color: 0xfef08a, blending: THREE.AdditiveBlending, transparent: true, opacity: 0.96, depthWrite: false}),
    14,
  );
  group.add(spinShafts, spinTips);

  const targetGlow = new THREE.Mesh(
    new THREE.SphereGeometry(0.135, 18, 18),
    new THREE.MeshBasicMaterial({color: 0x7dd3fc, transparent: true, opacity: 0.68, blending: THREE.AdditiveBlending, depthWrite: false}),
  );
  targetGlow.position.set(1.82, SOTA_AXIS_Y, 0);
  group.add(targetGlow);

  // Equatorial sin^2(theta) anisotropic 14.1 MeV neutron donut steered sideways toward 90/270 deg green detectors!
  const neutrons = makeNeutronBurst(group, new THREE.Vector3(1.82, SOTA_AXIS_Y, 0), 22, 0.92, true);

  return {
    group,
    update(simTime) {
      absGlow.scale.setScalar(0.92 + 0.10 * Math.sin(simTime * 10));
      for (let i = 0; i < 14; i++) {
        const u = (simTime * 0.34 + i / 14) % 1;
        beamCurve.getPointAt(u, dummy.position);
        // Before Stern-Gerlach / RF transitions (u < 0.28), spins are randomly tilted; after, cleanly aligned +Y!
        const tilt = u < 0.28 ? Math.sin(i * 2.1 + simTime * 4) * 1.2 * (1 - u / 0.28) : 0;
        dummy.rotation.set(tilt, 0, tilt * 0.5);
        dummy.scale.setScalar(1.0);
        dummy.updateMatrix();
        spinShafts.setMatrixAt(i, dummy.matrix);

        dummy.position.y += 0.115 * Math.cos(tilt);
        dummy.position.z += 0.115 * Math.sin(tilt);
        dummy.updateMatrix();
        spinTips.setMatrixAt(i, dummy.matrix);
      }
      spinShafts.instanceMatrix.needsUpdate = true;
      spinTips.instanceMatrix.needsUpdate = true;

      targetGlow.scale.setScalar(0.92 + 0.14 * Math.sin(simTime * 8));
      for (let i = 0; i < neutrons.dirs.length; i++) {
        const r = 0.09 + ((simTime * 1.4 + i * 0.15) % 1) * neutrons.maxR;
        dummy.position.copy(neutrons.origin).addScaledVector(neutrons.dirs[i], r);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.setScalar(1.0 - r * 0.35);
        dummy.updateMatrix();
        neutrons.pulses.setMatrixAt(i, dummy.matrix);
      }
      neutrons.pulses.instanceMatrix.needsUpdate = true;
    },
    dispose: () => disposeGroup(group),
  };
}
