# Resident particle state review

## Problem and cause

The previous adapter copied mass, charge, and six velocity components for each collision pair.
It then copied the new velocities back to JavaScript objects.
In simple terms, each pair crossed the language boundary with data that Rust could retain.
The orbit loop also created position and velocity arrays at each step.

## Change

Rust now owns the particle buffer for one complete run.
JavaScript uses direct views for position and velocity reads.
Collision batches send pair indices and random draws. Rust commits each batch to the particle buffer.
Rust also advances interior orbits in bulk.
The existing event solver retains boundary steps because its contact search has separate numerical requirements.
This split removes routine state copies and preserves the tested boundary method.
A full event-solver port would require a separate review and convergence study.

## Correctness evidence

Eight native integration tests passed. Four Rust unit tests passed.
The tests compare seeded results, all recorded particle states, legacy selectors, and three time-step levels.
They include absorption, reflection, zero fields, invalid steps, shared-view restoration, and unsupported collision cells.
The largest measured position difference was 1.74e-16 m.
The largest measured velocity difference was 3.64e-11 m/s.
Active flags match exactly. All retained particle components are finite.

Result tolerances remain 1e-10 relative plus 1e-12 absolute.
Particle comparisons use separate absolute tolerances: 1e-12 m and 1e-8 m/s, with 1e-10 relative tolerance.
A generic 1e-12 absolute tolerance failed near zero velocity because floating-point cancellation changes the final few digits.
The velocity tolerance applies only to the new particle-state comparison. It does not change result acceptance.
Undefined collision metrics in collisionless reference cases remain undefined.
The benchmark records these fields as JSON null in all implementations.

## Scope

The TypeScript implementation remains the default.
The research runner requires explicit `rust-resident` selection.
The browser does not load this research backend.
This is a code-equivalence check. It does not validate device performance.

## Performance evidence

The accepted run is `output/rust-resident-benchmark-v2/benchmark.json`.
It uses six cases, three trials, and three implementations: 54 fresh worker processes.
The earlier v1 run overlapped tests. Do not use v1 timings.
All retained result fields match in v2.

| Case | TypeScript ms | Resident Rust ms | TypeScript peak MiB | Resident peak MiB |
|---|---:|---:|---:|---:|
| fixed128 | 63.8 | 68.8 | 84.3 | 86.6 |
| fixed512 | 197.5 | 224.0 | 110.2 | 84.6 |
| fixed2048 | 730.0 | 817.3 | 203.3 | 112.3 |
| adaptive512 | 246.4 | 296.7 | 110.1 | 93.2 |
| closed512 | 219.0 | 238.7 | 105.8 | 82.5 |
| collisionless512 | 96.6 | 70.6 | 92.7 | 85.3 |

Values are medians. Peak memory includes Node, the loader, JavaScript, and WebAssembly.
Three trials do not establish statistical confidence or browser performance.
Collisionless execution improves by 27%. Collisional execution is 8–20% slower in these cases.
The largest fixed-cell case uses 45% less peak memory.
Small cases can use more memory because WebAssembly adds a fixed allocation cost.
Do not promote this backend to the default on these results.

The CPU profile is `output/rust-resident-verification-v1/resident.cpuprofile`.
It records one fixed2048 run. The largest sampled function is WebAssembly software FMA, with 133 samples.
The profile also shows collision orchestration, cell construction, and result calculations in TypeScript.
Software FMA is a measured investigation target. Its caller and numerical requirements require a separate check.
Do not replace stable norm calculations without overflow, underflow, and boundary-exclusion tests.

## Final checks

- `cargo +1.100.1 test --locked --manifest-path scientific/rust-particles/Cargo.toml`: four tests passed.
- `cargo +1.100.1 fmt --manifest-path scientific/rust-particles/Cargo.toml --check`: passed.
- `cargo +1.100.1 build --release --locked --target wasm32-unknown-unknown --manifest-path scientific/rust-particles/Cargo.toml`: passed.
- `node --import tsx --test tests/native/*.test.ts`: eight tests passed.
- `npm test`: 1,855 tests passed.
- `npm run typecheck`: passed.
- `npm run build`: passed, with the existing chunk-size warning.

Check logs are in `output/rust-resident-verification-v1/`.
The review checked active-state updates, event writes, buffer lifetime, and unchanged default result fields.
No persisted data format changes. Unsupported resident collision modes fail before particle construction.
The source check includes both Rust modules. Old binaries require a rebuild.
