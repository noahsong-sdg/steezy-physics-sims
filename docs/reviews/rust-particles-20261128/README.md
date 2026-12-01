# Rust particle collision review

## Profile and scope

The active particle loops run in TypeScript. OpenMC already performs neutron and photon transport in native code. The active Python campaign code does not contain these particle loops.

The retained Node CPU profile used three seeded double-well runs, with 256 representatives per species and 200 steps. Evidence: `output/rust-particle-profile-v1`. `collideCoulombCell` and `scatterCoulombPair` contributed 62 application self samples. These sampling counts identify candidates; they are not precise elapsed-time fractions. The profile used Node with tsx. It does not measure browser performance.

## Change and cause

Rust WebAssembly now supports batched Takizuka–Abe pair scattering. The caller retains cell selection, pairing, random streams, observations, and boundary events. Fixed, adaptive, and axisymmetric cell modes can select the kernel. Nanbu scattering remains in TypeScript.

The first port allocated temporary arrays for every pair and recalculated angular variance twice. This increased runtime and memory. The revised adapter writes directly into reusable buffers. Phase zero retains relative speed and variance for phase one. Pair observations use ordinary velocity arrays without temporary typed-array slices.

Two phases preserve random-stream order. Zero-variance pairs consume no angular draws. The observer must not draw random numbers or change unprocessed pairs. The double-well observer meets this condition. This explicit batch contract does not change the original callback contract when no kernel is selected.

## Decision

Keep TypeScript as the default. The tested Rust path has no consistent speed or memory advantage. The offline research runner exposes Rust explicitly for further measurements. The browser retains its original implementation and result schema.

Array packing, two WebAssembly calls per cell, and conversion back to particle objects remain required at this boundary. I infer that these costs contribute to the remaining overhead. The benchmark does not isolate these costs from WebAssembly arithmetic.

A broader migration should first give Rust ownership of particle arrays. Then orbit and collision batches can share those arrays. Event localization and random-stream checks must remain part of that work. Split this architecture work from browser integration. Do not replace validated event calculations inside a local performance patch.

## Correctness and compatibility

Pair tests compare velocities, variance, diagnostics, observer impulses, and exact random draw counts. Tests cover odd and even populations, unequal masses and charges, identical velocities, zero density, and very small density. Full seeded simulations compare histories, distributions, conservation diagnostics, regime records, and collection counts in all three cell modes.

Legacy tests omit saved random and angular-law selectors. They retain the original default behavior. Stale WebAssembly sources, disposed buffers, and unsupported angular laws fail explicitly. The module uses no third-party Rust dependencies.

The full suite detected an added backend field in the default result. The corrected implementation adds that field only to explicit Rust results. The original frozen trajectory and raw-result schema remain unchanged by default.

## Benchmark method

Final evidence: `output/rust-particles-benchmark-v5/benchmark.json`. Six cases each use three fresh processes per implementation. Processes run serially. Each cell case performs 200 collision updates and retains eleven complete velocity states. Simulation cases retain complete result records. Relative and absolute comparison limits are 1e-10 and 1e-12. Cell checks separately require normalized energy and momentum residuals below 1e-12.

Operation timings exclude imports and module initialization. Separate columns record initialization and total time. Peak resident memory includes Node, tsx, inputs, outputs, and WebAssembly. Memory measurements are process peaks, not isolated kernel allocations. Exact source snapshots and worker records remain beside the manifest.

The results do not establish browser performance or device accuracy. Existing physical convergence and validation requirements remain open. The new Linux workflow has not run remotely.

## Measured results

| Case | TypeScript ms | Rust ms | Speed ratio | TypeScript peak MB | Rust peak MB |
| --- | ---: | ---: | ---: | ---: | ---: |
| cell-8 | 1.58 | 2.20 | 0.71 | 70.9 | 73.4 |
| cell-128 | 6.50 | 8.88 | 0.73 | 80.2 | 82.8 |
| cell-2048 | 53.50 | 67.96 | 0.79 | 91.2 | 94.5 |
| fixed | 59.82 | 64.60 | 0.93 | 88.7 | 91.3 |
| adaptive | 67.27 | 71.65 | 0.94 | 89.4 | 90.8 |
| axisymmetric | 74.09 | 80.87 | 0.92 | 96.1 | 96.8 |

MB means 1,000,000 bytes. A speed ratio above one means Rust was faster. Initialization remains available in the manifest and worker records. These measurements support retaining the TypeScript default.

## Verification results

- `cargo +1.100.1 test --locked --manifest-path scientific/rust-particles/Cargo.toml`: 2 tests passed.
- `cargo +1.100.1 build --release --locked --target wasm32-unknown-unknown --manifest-path scientific/rust-particles/Cargo.toml`: passed.
- `cargo +1.100.1 fmt --check --manifest-path scientific/rust-particles/Cargo.toml`: passed.
- `node --import tsx --test tests/native/rust-coulomb.test.ts`: 4 tests passed.
- `node --import tsx scripts/benchmark-rust-particles.ts output/rust-particles-benchmark-v5`: all six cases passed, with three trials per implementation.
- `npm test`: 1,855 tests passed after the default-schema correction.
- `npm run typecheck`: passed.
- `npm run build`: passed, with existing large-chunk notices.

`npm run typecheck:tests` reported six type errors in `tests/target-radiation.test.ts`. The unannotated fixture widens `stoppingModel` to `string`. A clean source copy of the prior commit produced the same six errors. Evidence: `output/rust-particles-verification-v1/baseline-test-typecheck.log`. This change leaves that unrelated fixture unchanged.

The command-line smoke runs passed for both implementations. A repeated output path failed with `EEXIST` and preserved its original bytes. Evidence: `output/rust-particles-smoke-v1/checks.json`. Both research records retain `qualified=false` and source and input hashes.
