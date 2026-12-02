import type { CoulombIon } from './coulomb.js';
import type { Particle, Vec } from './physics.js';
import type { DoublewellConfig } from './doublewell-dynamics.js';
import type { SampledRegimeCell } from './doublewell-regime.js';
import type { DoublewellAdvance, DoublewellModel } from './doublewell-orbits.js';
import { instantiateParticles, type CoulombBatchKernel } from './rust-coulomb.js';
type Ion = CoulombIon & Particle & { active: boolean };
export interface ResidentSteps {
  readonly statistics: {
    bulkParticleSteps: number;
    boundaryParticleSteps: number;
    stateBytes: number;
    wasmMemoryBytes: number;
  };
  randomStreams(seed: number): { source: () => number; collision: () => number };
  regimeSamples(config: DoublewellConfig, weight: number): SampledRegimeCell[];
  contact(
    particle: Particle,
    species: { massU: number; chargeState: number },
    dt: number,
    model: DoublewellModel,
    periodic: boolean,
  ): DoublewellAdvance;
  attach(ions: Ion[]): void;
  moments(config: DoublewellConfig): {
    energyJ: number;
    canonicalMomentum: number;
    species: {
      active: number;
      meanRadius: number | null;
      temperatureEV: number | null;
      rotationRadS: number | null;
      meanCanonicalMomentum: number | null;
    }[];
  };
  /** Partition views are read-only and expire at the next partition call. */
  partition(
    config: DoublewellConfig,
    weight: number,
  ): { indices: Float64Array; volumeM3: number; densityM3: number }[];
  collideIndices(
    indices: Float64Array,
    density: number,
    log: number,
    dt: number,
    magnetic: number,
    random: () => number,
    collisionMethod?: DoublewellConfig['collisionMethod'],
    scattering?: DoublewellConfig['collisionScattering'],
  ): Float64Array;
  /** Return boundary indices in particle order. The view expires at the next advance. */
  advance(dt: number, model: DoublewellModel, periodic: boolean): Float64Array;
  write(ion: Ion, particle: Particle): void;
  deactivate(ion: Ion): void;
  /** Summary: pairs, max/mean variance, large angles, unpaired, zero-relative,
   * cell torque, absolute pair torque, squared pair torque, separation² sum/max, radial separation² sum/max. */
  collideCell(
    ions: Ion[],
    density: number,
    log: number,
    dt: number,
    magnetic: number,
    random: () => number,
    collisionMethod?: DoublewellConfig['collisionMethod'],
    scattering?: DoublewellConfig['collisionScattering'],
  ): Float64Array;
}
/** Bind one ensemble for this kernel's lifetime. Views expire on disposal. */
export async function createResidentParticles(
  bytes: Uint8Array,
  source: string,
  binarySHA256: string,
): Promise<CoulombBatchKernel> {
  const e = await instantiateParticles(bytes, source);
  let disposed = false,
    bound = false,
    pending = false,
    n = 0,
    state = 0,
    work = 0,
    output = 0,
    control = 0,
    axControl = 0,
    flags = 0,
    count = 0,
    members = 0,
    stats = 0,
    partition = 0,
    regimeStats = 0;
  const contactInput = e.mass_particles_alloc(8),
    contactOutput = e.mass_particles_alloc(8),
    contactControl = e.mass_particles_alloc(7),
    contactScratch = e.mass_particles_alloc(20480);
  const randomState = e.mass_particles_alloc(14),
    randomOutput = e.mass_particles_alloc(512);
  let streamsCreated = false;
  let indices = new WeakMap<CoulombIon, number>();
  let partitionViews = new WeakSet<Float64Array>();
  const alive = () => {
    if (disposed) throw new Error('The resident particle kernel is disposed.');
  };
  const check = (code: number) => {
    if (code) throw new Error('Rust rejected a resident particle step or collision.');
  };
  const view = (pointer: number, length: number) =>
    new Float64Array(e.memory.buffer, pointer, length);
  let randomViews = [view(randomOutput, 256), view(randomOutput + 8 * 256, 256)];
  const index = (ion: CoulombIon) => {
    const i = indices.get(ion);
    if (i === undefined) throw new Error('The ion does not belong to this resident ensemble.');
    return i;
  };
  const uniform = (random: () => number) => {
    const u = random();
    if (!Number.isFinite(u) || u < 0 || u >= 1)
      throw new Error('Collision RNG must return uniform values in [0,1).');
    return u;
  };
  const drawAngles = (
    input: Float64Array,
    result: Float64Array,
    random: () => number,
    draws = 3,
  ) => {
    for (let i = 0; i < count; i++)
      if (result[7 * i + 6] !== 0)
        for (let j = 0; j < draws; j++) {
          input[3 + 5 * i + 2 + j] = uniform(random);
        }
  };
  const prepare = (
    ions: CoulombIon[],
    order: number[],
    density: number,
    log: number,
    dt: number,
    random: () => number,
  ) => {
    count = Math.floor(order.length / 2);
    if (count > Math.floor(n / 2))
      throw new Error('The resident collision batch exceeds its ensemble.');
    const input = view(work, 3 + 5 * count),
      result = view(output, 7 * count);
    input.set([density, log, dt]);
    for (let i = 0; i < count; i++)
      input.set([index(ions[order[2 * i]]), index(ions[order[2 * i + 1]]), 0, 0, 0], 3 + 5 * i);
    check(e.mass_resident_collide(state, 9 * n, work, input.length, output, result.length, 0));
    drawAngles(input, result, random);
    return { input, result };
  };
  const finishCell = (
    size: number,
    density: number,
    log: number,
    dt: number,
    magnetic: number,
    random: () => number,
    collisionMethod?: DoublewellConfig['collisionMethod'],
    scattering?: DoublewellConfig['collisionScattering'],
  ) => {
    if (![density, log, dt, magnetic].every(Number.isFinite) || density < 0 || log <= 0 || dt < 0)
      throw new Error('Invalid resident collision parameters.');
    const summary = view(stats, 13);
    if (size < 2 || density === 0 || dt === 0) return summary;
    const uniforms = view(members + 8 * 2 * size, size);
    for (let i = size - 1; i > 0; i--) uniforms[i - 1] = uniform(random);
    count = Math.floor(size / 2);
    const input = view(work, 3 + 5 * count),
      result = view(output, 7 * count);
    input.set([density * (size % 2 ? 1 : (size - 1) / size), log, dt]);
    const cm = collisionMethod === 'axisymmetric' ? 2 : collisionMethod === 'adaptive' ? 1 : 0;
    const sm = scattering === 'nanbu' ? 1 : 0;
    if (cm === 2 || sm === 1) {
      check(
        e.mass_resident_prepare_mode(
          state,
          9 * n,
          work,
          input.length,
          output,
          result.length,
          members,
          3 * size,
          cm,
          sm,
        ),
      );
      drawAngles(input, result, random, sm === 1 ? 2 : 3);
      check(
        e.mass_resident_cell_mode(
          state,
          9 * n,
          work,
          input.length,
          output,
          result.length,
          members,
          size,
          magnetic,
          stats,
          cm,
          sm,
        ),
      );
    } else {
      check(
        e.mass_resident_prepare(
          state,
          9 * n,
          work,
          input.length,
          output,
          result.length,
          members,
          3 * size,
        ),
      );
      drawAngles(input, result, random, 3);
      check(
        e.mass_resident_cell(
          state,
          9 * n,
          work,
          input.length,
          output,
          result.length,
          members,
          size,
          magnetic,
          stats,
        ),
      );
    }
    return summary;
  };
  const kernel: CoulombBatchKernel = {
    provenance: { backend: 'rust-wasm-resident-v9', binarySHA256 },
    resident: {
      get statistics() {
        alive();
        if (!bound) throw new Error('Bind particles before reading resident statistics.');
        const s = view(flags, n + 3);
        return {
          bulkParticleSteps: s[n + 1],
          boundaryParticleSteps: s[n + 2],
          stateBytes: 9 * n * 8,
          wasmMemoryBytes: e.memory.buffer.byteLength,
        };
      },
      contact(p, species, dt, m, periodic) {
        alive();
        if (pending) throw new Error('Commit collisions before a contact step.');
        view(contactInput, 8).set([
          species.massU,
          species.chargeState,
          ...p.position,
          ...p.velocity,
        ]);
        view(contactControl, 7).set([
          dt,
          m.radius,
          m.length,
          m.magneticT,
          m.voltage,
          m.quadraticShape,
          Number(periodic),
        ]);
        const code = e.mass_contact_advance(
          contactInput,
          8,
          contactControl,
          7,
          contactOutput,
          8,
          contactScratch,
          20480,
        );
        if (code === 2) throw new Error('Unresolved wall polynomial: reduce timestep.');
        if (code === 3)
          throw new Error(
            'Unresolved grazing wall contact: reduce timestep or change grazing initial data.',
          );
        check(code);
        const d = view(contactOutput, 8),
          position = [d[0], d[1], d[2]] as Vec,
          particle = { position, velocity: [d[3], d[4], d[5]] as Vec };
        const destination = d[7] === 1 ? 'wall' : d[7] === 2 ? 'end' : 'source';
        return {
          particle,
          elapsedS: d[6],
          hit: d[7] ? { destination, timeS: d[6], position: [...position] } : null,
        };
      },
      randomStreams(seed) {
        alive();
        if (bound || streamsCreated)
          throw new Error('Create resident random streams once, before binding particles.');
        if (!Number.isSafeInteger(seed) || seed < 0 || seed > 0xffffffff)
          throw new Error('Philox seed must be uint32.');
        streamsCreated = true;
        const streams = [0, 1].map((tag) => {
          const state = randomState + 8 * 7 * tag,
            output = randomOutput + 8 * 256 * tag;
          view(state, 7).set([seed, tag, 0, 0, 0, 0, 0]);
          let index = 0,
            available = 0;
          return () => {
            alive();
            if (index === available) {
              available = e.mass_random_fill(state, 7, output, 256);
              index = 0;
              if (available < 0) throw new Error('Rust rejected the Philox stream state.');
              if (available === 0)
                throw new Error('Philox 128-bit counter exhausted; stream would repeat.');
            }
            return randomViews[tag][index++];
          };
        });
        return { source: streams[0], collision: streams[1] };
      },
      attach(ions) {
        alive();
        if (bound) throw new Error('A resident kernel binds one ensemble.');
        if (new Set(ions).size !== ions.length)
          throw new Error('Resident particles must be distinct.');
        n = ions.length;
        state = e.mass_particles_alloc(9 * n);
        work = e.mass_particles_alloc(3 + 5 * Math.floor(n / 2));
        output = e.mass_particles_alloc(7 * Math.floor(n / 2));
        control = e.mass_particles_alloc(7);
        axControl = e.mass_particles_alloc(9);
        flags = e.mass_particles_alloc(n + 3);
        members = e.mass_particles_alloc(5 * n + 4);
        stats = e.mass_particles_alloc(13);
        partition = e.mass_particles_alloc(1 + 5 * n);
        regimeStats = e.mass_particles_alloc(17);
        bound = true;
        randomViews = [view(randomOutput, 256), view(randomOutput + 8 * 256, 256)];
        const data = view(state, 9 * n);
        ions.forEach((p, i) => {
          indices.set(p, i);
          data.set([p.massU, p.chargeState, ...p.position, ...p.velocity, Number(p.active)], 9 * i);
          p.position = view(state + 8 * (9 * i + 2), 3) as unknown as Vec;
          p.velocity = view(state + 8 * (9 * i + 5), 3) as unknown as Vec;
        });
      },
      advance(dt, m, periodic) {
        alive();
        if (!bound || pending)
          throw new Error('Bind particles and commit collisions before a resident step.');
        view(control, 7).set([
          dt,
          m.radius,
          m.length,
          m.magneticT,
          m.voltage,
          m.quadraticShape,
          Number(periodic),
        ]);
        check(e.mass_resident_advance(state, 9 * n, control, 7, flags, n + 3));
        return view(flags, view(flags, n + 3)[n]);
      },
      collideCell(ions, density, log, dt, magnetic, random, collisionMethod, scattering) {
        alive();
        if (!bound || pending)
          throw new Error('Bind particles and commit collisions before a resident cell.');
        if (
          ![density, log, dt, magnetic].every(Number.isFinite) ||
          density < 0 ||
          log <= 0 ||
          dt < 0
        )
          throw new Error('Invalid resident collision parameters.');
        if (ions.length > n || new Set(ions).size !== ions.length)
          throw new Error('A resident cell requires distinct ensemble members.');
        const memberView = view(members, ions.length),
          summary = view(stats, 13);
        summary.fill(0);
        summary[4] = ions.length % 2;
        for (let i = 0; i < ions.length; i++) {
          const p = ions[i];
          memberView[i] = index(p);
          if (
            !Number.isFinite(p.massU) ||
            p.massU <= 0 ||
            !Number.isSafeInteger(p.chargeState) ||
            p.chargeState < 1 ||
            p.velocity.length !== 3 ||
            !Number.isFinite(p.velocity[0]) ||
            !Number.isFinite(p.velocity[1]) ||
            !Number.isFinite(p.velocity[2])
          )
            throw new Error('Invalid resident collision ion.');
        }
        return finishCell(
          ions.length,
          density,
          log,
          dt,
          magnetic,
          random,
          collisionMethod,
          scattering,
        );
      },
      collideIndices(indices, density, log, dt, magnetic, random, collisionMethod, scattering) {
        alive();
        if (!bound || pending || !partitionViews.has(indices))
          throw new Error('Use a current resident partition view.');
        view(members, indices.length).set(indices);
        view(stats, 13).fill(0);
        view(stats, 13)[4] = indices.length % 2;
        return finishCell(
          indices.length,
          density,
          log,
          dt,
          magnetic,
          random,
          collisionMethod,
          scattering,
        );
      },
      regimeSamples(c, weight) {
        alive();
        if (!bound || pending)
          throw new Error('Bind particles and commit collisions before sampling a regime.');
        const axisymmetric = c.collisionMethod === 'axisymmetric';
        return kernel.resident!.partition(c, weight).map((cell) => {
          check(
            axisymmetric
              ? e.mass_axisymmetric_regime_cell(
                  state,
                  9 * n,
                  cell.indices.byteOffset,
                  cell.indices.length,
                  regimeStats,
                  17,
                )
              : e.mass_resident_regime_cell(
                  state,
                  9 * n,
                  cell.indices.byteOffset,
                  cell.indices.length,
                  regimeStats,
                  17,
                ),
          );
          const d = view(regimeStats, 17),
            count = d[0];
          const species = d[2]
            ? Array.from({ length: d[2] }, (_, i) => {
                const o = 3 + 7 * i;
                return {
                  massU: d[o],
                  chargeState: d[o + 1],
                  fraction: d[o + 2] / count,
                  temperatureEV: d[o + 3],
                  meanVelocity: [d[o + 4], d[o + 5], d[o + 6]] as Vec,
                };
              })
            : null;
          return { count, densityM3: cell.densityM3, chargeSum: d[1], species };
        });
      },
      moments(c) {
        alive();
        if (!bound || pending)
          throw new Error('Bind particles and commit collisions before calculating moments.');
        view(control, 7).set([
          c.radius,
          c.voltage,
          c.quadraticShape,
          c.magneticT,
          c.particlesPerSpecies,
          0,
          0,
        ]);
        check(e.mass_resident_moments(state, 9 * n, control, 7, stats, 13));
        const d = view(stats, 13);
        return {
          energyJ: d[0],
          canonicalMomentum: d[1],
          species: [0, 1].map((i) => {
            const o = 2 + 5 * i;
            return {
              active: d[o],
              meanRadius: d[o] ? d[o + 1] : null,
              temperatureEV: d[o] ? d[o + 2] : null,
              rotationRadS: d[o] ? d[o + 3] : null,
              meanCanonicalMomentum: d[o] ? d[o + 4] : null,
            };
          }),
        };
      },
      partition(c, weight) {
        alive();
        if (!bound || pending)
          throw new Error('Bind particles and commit collisions before partitioning.');
        partitionViews = new WeakSet();
        if (c.collisionMethod === 'axisymmetric') {
          const sourceAligned = Boolean(c.collisionSourceAligned && c.initialState === 'pulse');
          view(axControl, 9).set([
            c.radius,
            c.length,
            weight,
            c.cellsAcross,
            c.collisionAxialCells ?? Math.ceil(c.length / (c.radius / c.cellsAcross)),
            Number(sourceAligned),
            sourceAligned ? c.sourceRadius : 0,
            Number(sourceAligned),
            sourceAligned ? c.length * c.pulseLengthFraction : 0,
          ]);
          check(
            e.mass_axisymmetric_partition(
              state,
              9 * n,
              axControl,
              9,
              partition,
              1 + 5 * n,
              members,
              5 * n + 4,
            ),
          );
        } else {
          view(control, 7).set([
            c.radius,
            c.length,
            weight,
            c.collisionMethod === 'adaptive' ? 1 : 0,
            c.cellsAcross,
            c.collisionTarget ?? 32,
            c.collisionMaxDepth ?? 15,
          ]);
          check(
            e.mass_resident_partition(
              state,
              9 * n,
              control,
              7,
              partition,
              1 + 5 * n,
              members,
              5 * n + 4,
            ),
          );
        }
        const data = view(partition, 1 + 5 * n);
        return Array.from({ length: data[0] }, (_, i) => {
          const offset = data[1 + 4 * i],
            size = data[2 + 4 * i],
            volumeM3 = data[3 + 4 * i];
          const indices = data.subarray(1 + 4 * n + offset, 1 + 4 * n + offset + size);
          partitionViews.add(indices);
          return { indices, volumeM3, densityM3: (size * weight) / volumeM3 };
        });
      },
      write(ion, p) {
        alive();
        const i = index(ion),
          position = view(state + 8 * (9 * i + 2), 3),
          velocity = view(state + 8 * (9 * i + 5), 3);
        position.set(p.position);
        velocity.set(p.velocity);
        ion.position = position as unknown as Vec;
        ion.velocity = velocity as unknown as Vec;
      },
      deactivate(ion) {
        alive();
        view(state, 9 * n)[9 * index(ion) + 8] = 0;
      },
    },
    scatter(ions, order, density, log, dt, random) {
      alive();
      if (!bound || pending)
        throw new Error('Bind particles and commit the preceding resident collision.');
      const { input, result } = prepare(ions, order, density, log, dt, random);
      check(e.mass_resident_collide(state, 9 * n, work, input.length, output, result.length, 1));
      pending = true;
      return result;
    },
    commit() {
      alive();
      if (!pending) throw new Error('There is no resident collision to commit.');
      check(e.mass_resident_collide(state, 9 * n, work, 3 + 5 * count, output, 7 * count, 2));
      pending = false;
    },
    dispose() {
      if (disposed) return;
      if (bound)
        for (const [p, length] of [
          [state, 9 * n],
          [work, 3 + 5 * Math.floor(n / 2)],
          [output, 7 * Math.floor(n / 2)],
          [control, 7],
          [axControl, 9],
          [flags, n + 3],
          [members, 5 * n + 4],
          [stats, 13],
          [partition, 1 + 5 * n],
          [regimeStats, 17],
        ])
          e.mass_particles_free(p, length);
      for (const [p, length] of [
        [contactInput, 8],
        [contactOutput, 8],
        [contactControl, 7],
        [contactScratch, 20480],
      ])
        e.mass_particles_free(p, length);
      e.mass_particles_free(randomState, 14);
      e.mass_particles_free(randomOutput, 512);
      indices = new WeakMap();
      partitionViews = new WeakSet();
      disposed = true;
    },
  };
  return kernel;
}
