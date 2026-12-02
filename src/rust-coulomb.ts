import type { CoulombIon } from './coulomb.js';
export interface CoulombBatchKernel {
  readonly provenance: { backend: string; binarySHA256: string };
  scatter(
    ions: CoulombIon[],
    order: number[],
    density: number,
    log: number,
    dt: number,
    random: () => number,
  ): Float64Array;
  dispose(): void;
  commit?(): void;
  resident?: import('./rust-resident.js').ResidentSteps;
}
export interface ParticleExports extends WebAssembly.Exports {
  memory: WebAssembly.Memory;
  mass_resident_regime_cell: (
    state: number,
    len: number,
    indices: number,
    count: number,
    out: number,
    outLen: number,
  ) => number;
  mass_contact_advance: (
    input: number,
    inputLen: number,
    control: number,
    controlLen: number,
    out: number,
    outLen: number,
    scratch: number,
    scratchLen: number,
  ) => number;
  mass_random_fill: (state: number, len: number, out: number, outLen: number) => number;
  mass_particles_alloc: (length: number) => number;
  mass_particles_free: (pointer: number, length: number) => void;
  mass_particles_pairs: (
    input: number,
    length: number,
    output: number,
    outLength: number,
    phase: number,
  ) => number;
  mass_particles_sources_ptr: () => number;
  mass_particles_sources_len: () => number;
  mass_resident_moments: (
    state: number,
    len: number,
    control: number,
    controlLen: number,
    output: number,
    outLen: number,
  ) => number;
  mass_resident_partition: (
    state: number,
    len: number,
    control: number,
    controlLen: number,
    output: number,
    outLen: number,
    scratch: number,
    scratchLen: number,
  ) => number;
  mass_resident_prepare: (
    state: number,
    len: number,
    work: number,
    workLen: number,
    output: number,
    outLen: number,
    members: number,
    membersLen: number,
  ) => number;
  mass_resident_cell: (
    state: number,
    len: number,
    work: number,
    workLen: number,
    output: number,
    outLen: number,
    members: number,
    membersLen: number,
    magnetic: number,
    stats: number,
  ) => number;
  mass_resident_advance: (
    state: number,
    len: number,
    control: number,
    controlLen: number,
    flags: number,
    flagsLen: number,
  ) => number;
  mass_resident_collide: (
    state: number,
    len: number,
    work: number,
    workLen: number,
    output: number,
    outputLen: number,
    phase: number,
  ) => number;
  mass_axisymmetric_partition: (
    state: number,
    len: number,
    control: number,
    controlLen: number,
    out: number,
    outLen: number,
    scratch: number,
    scratchLen: number,
  ) => number;
  mass_axisymmetric_regime_cell: (
    state: number,
    len: number,
    indices: number,
    count: number,
    out: number,
    outLen: number,
  ) => number;
  mass_resident_collide_mode: (
    state: number,
    len: number,
    work: number,
    workLen: number,
    output: number,
    outputLen: number,
    phase: number,
    collisionMethod: number,
    scatteringMode: number,
  ) => number;
  mass_resident_prepare_mode: (
    state: number,
    len: number,
    work: number,
    workLen: number,
    output: number,
    outputLen: number,
    members: number,
    membersLen: number,
    collisionMethod: number,
    scatteringMode: number,
  ) => number;
  mass_resident_cell_mode: (
    state: number,
    len: number,
    work: number,
    workLen: number,
    output: number,
    outputLen: number,
    members: number,
    membersLen: number,
    magnetic: number,
    stats: number,
    collisionMethod: number,
    scatteringMode: number,
  ) => number;
}
export async function instantiateParticles(bytes: Uint8Array, expectedSource: string) {
  const { instance } = await WebAssembly.instantiate(bytes as Uint8Array<ArrayBuffer>, {}),
    e = instance.exports as ParticleExports;
  const embedded = new TextDecoder().decode(
    new Uint8Array(e.memory.buffer, e.mass_particles_sources_ptr(), e.mass_particles_sources_len()),
  );
  if (embedded !== expectedSource)
    throw new Error('The Rust particle module is stale. Rebuild scientific/rust-particles.');
  return e;
}
/** Observers must not draw random numbers or change unprocessed pairs in batch mode. */
export async function createRustCoulombKernel(
  bytes: Uint8Array,
  expectedSource: string,
  binarySHA256: string,
): Promise<CoulombBatchKernel> {
  const e = await instantiateParticles(bytes, expectedSource);
  let capacity = 0,
    inputPointer = 0,
    outputPointer = 0,
    disposed = false;
  const release = () => {
    if (capacity) {
      e.mass_particles_free(inputPointer, 3 + 13 * capacity);
      e.mass_particles_free(outputPointer, 7 * capacity);
      capacity = 0;
    }
  };
  return {
    provenance: { backend: 'rust-wasm-TA-v1', binarySHA256 },
    dispose() {
      release();
      disposed = true;
    },
    scatter(ions, order, density, log, dt, random) {
      if (disposed) throw new Error('The Rust particle kernel is disposed.');
      const count = Math.floor(order.length / 2);
      if (count > capacity) {
        release();
        capacity = count;
        inputPointer = e.mass_particles_alloc(3 + 13 * capacity);
        outputPointer = e.mass_particles_alloc(7 * capacity);
      }
      if (!count) return new Float64Array();
      const input = new Float64Array(e.memory.buffer, inputPointer, 3 + 13 * count),
        output = new Float64Array(e.memory.buffer, outputPointer, 7 * count);
      input.set([density, log, dt]);
      for (let i = 0; i < count; i++) {
        const a = ions[order[2 * i]],
          b = ions[order[2 * i + 1]],
          offset = 3 + 13 * i;
        input[offset] = a.massU;
        input[offset + 1] = a.chargeState;
        input[offset + 2] = b.massU;
        input[offset + 3] = b.chargeState;
        for (let j = 0; j < 3; j++) {
          input[offset + 4 + j] = a.velocity[j];
          input[offset + 7 + j] = b.velocity[j];
          input[offset + 10 + j] = 0;
        }
      }
      const call = (phase: number) => {
        if (e.mass_particles_pairs(inputPointer, input.length, outputPointer, output.length, phase))
          throw new Error('Rust rejected a Coulomb pair or angular variance.');
      };
      call(0);
      for (let i = 0; i < count; i++)
        if (output[7 * i + 6] !== 0)
          for (let j = 0; j < 3; j++) {
            const u = random();
            if (!Number.isFinite(u) || u < 0 || u >= 1)
              throw new Error('Collision RNG must return uniform values in [0,1).');
            input[3 + 13 * i + 10 + j] = u;
          }
      call(1);
      return output;
    },
  };
}
