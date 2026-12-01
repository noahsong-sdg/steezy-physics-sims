# Resident cell collision review

## Problem and cause

The previous resident kernel reduced memory use but remained slower for collisional runs.
The CPU profile traced software fused multiply-add calls to Rust `hypot` in collision rotations and orbit travel bounds.
The adapter also returned every pair result to a JavaScript diagnostic loop before a third call committed velocities.
In simple terms, repeated vector calculations used an expensive software path, and pair work crossed the language boundary too often.

## Fix and choice

The new norm scales each vector by its largest absolute component before squaring and taking a square root.
This preserves the numerical range without intermediate squared overflow or underflow.
A direct unscaled sum of squares would lose this protection.
A TypeScript norm callback would retain frequent language-boundary calls.

Rust now shuffles cell members, prepares pair indices, rotates pairs, calculates collision diagnostics, and commits velocities.
The adapter uses two Rust calls per cell, with angular random draws between them.
It retains the original random generator and draw order, including odd cells and zero-variance pairs.
It retains the original cell-member order for canonical-momentum sums.
The diagnostic buffer replaces per-pair JavaScript result arrays in the resident simulation path.
This choice removes the measured pair loop while keeping the existing cell geometry and random streams.
It does not require a complete simulator rewrite.

The source check now includes `cell.rs`. Stale binaries fail before execution.
The resident provenance name is `rust-wasm-resident-v2`.
The generic copying adapter remains available for comparison and axisymmetric collisions.
No public default, persisted scenario format, or result field changed.

## Measurements

The accepted benchmark is `output/rust-resident-cells-benchmark-v2/benchmark.json`.
It records six cases, three implementations, and three trials: 54 fresh worker processes.
Implementation order rotates across trials. No test suite ran during this benchmark.
The report retains source hashes, source copies, raw worker results, and process logs.
All result fields and final particle states match the TypeScript reference within the existing tolerances.
Particle position tolerance is 1e-12 m plus 1e-10 relative tolerance.
Particle velocity tolerance is 1e-8 m/s plus 1e-10 relative tolerance.
Defined result values retain 1e-12 absolute plus 1e-10 relative tolerance.
Active flags match exactly in the unit comparisons.
The collisionless reference has undefined metrics. JSON records these existing values as null in each implementation.

| Case | TypeScript ms | Resident Rust ms | Speed ratio | TypeScript peak MiB | Resident peak MiB |
|---|---:|---:|---:|---:|---:|
| fixed128 | 62.8 | 40.3 | 1.56 | 82.6 | 84.7 |
| fixed512 | 180.1 | 101.8 | 1.77 | 107.7 | 87.4 |
| fixed2048 | 805.1 | 344.9 | 2.33 | 203.0 | 96.9 |
| adaptive512 | 235.3 | 168.4 | 1.40 | 108.7 | 96.4 |
| closed512 | 190.7 | 106.2 | 1.80 | 106.2 | 82.1 |
| collisionless512 | 92.1 | 46.6 | 1.98 | 90.1 | 84.4 |

Values are medians. The speed ratio is TypeScript elapsed time divided by resident Rust elapsed time.
Peak memory includes Node and WebAssembly. Small cases can use more memory because WebAssembly adds fixed allocations.
The largest fixed-cell case uses 52% less peak memory in this run.
Three trials do not establish statistical confidence. Runtime and garbage collection affect peak memory.
These measurements do not establish browser performance or experimental validation.
The v1 benchmark is an intermediate measurement before the Rust shuffle change.

The final profile is `output/rust-resident-cells-verification-v1/resident-final.cpuprofile`.
It records zero samples in the software fused-arithmetic function, compared with 133 in the previous resident profile.
Sample counts are diagnostic evidence, not a formal timing comparison.
The adapter, cell construction, and regime calculations remain visible costs.
Source sampling, cell construction, random generation, boundary contact, and general result calculations still use TypeScript.
The browser default remains TypeScript until browser integration has separate correctness and performance checks.

## Correctness and limits

The tests compare all recorded particle states for fixed and adaptive collisions, absorption, reflection, and zero fields.
They also compare legacy saved selectors at three time-step levels.
Cell tests cover empty, single, even, and odd membership with five density levels.
They check exact random draw counts, collision diagnostics, scaled torque, energy conservation, and momentum conservation.
Invalid random draws, duplicate members, unknown particles, and invalid parameters fail before velocity commit.
The norm tests cover zero, large, small, subnormal, and overflowing magnitudes.
Near-wall tests confirm that the TypeScript contact solver retains steps within the exclusion margin.

The adapter allocates all scratch buffers before it creates shared particle views.
The review checked buffer lengths, pointer ranges, event writes, active flags, and cell order.
The new raw Rust exports require valid non-overlapping buffers. The TypeScript adapter owns those buffers.
The change adds no network access or external dependencies.

## Verification

Logs are in `output/rust-resident-cells-verification-v1/`.

- `cargo +1.100.1 test --locked --manifest-path scientific/rust-particles/Cargo.toml`: seven tests passed.
- `cargo +1.100.1 fmt --manifest-path scientific/rust-particles/Cargo.toml --check`: passed.
- `cargo +1.100.1 build --release --locked --target wasm32-unknown-unknown --manifest-path scientific/rust-particles/Cargo.toml`: passed.
- `node --import tsx --test tests/native/*.test.ts`: ten tests passed.
- `npm test`: 1,855 tests passed.
- `npm run typecheck`: passed.
- `npm run build`: passed, with the existing chunk-size warning.
- `npm run typecheck:tests`: failed with six existing errors in `tests/target-radiation.test.ts`.

The test-typecheck errors widen `stoppingModel` from a literal type to `string`.
The earlier isolated baseline log has the same six errors at the same lines.
That log is `output/rust-particles-verification-v1/baseline-test-typecheck.log`.
This change does not edit that test or its configuration type.
No new error refers to the particle adapter or its tests.

The focused particle-script typecheck also passed:

```sh
node_modules/.bin/tsc --ignoreConfig --noEmit --checkers 1 --target ES2023 --module NodeNext --moduleResolution NodeNext --strict --skipLibCheck --types node scripts/benchmark-rust-resident.ts scripts/run-rust-particles.ts
```
