# Rust particle execution review — 28 November 2026

## Result

The browser now selects resident Rust for TA scattering with fixed or adaptive Cartesian cells. An explicit TypeScript reference request remains available. Nanbu and axisymmetric cases retain TypeScript. A failed WASM load reports an error.

## Problems and fixes

JavaScript rebuilt collision cells from particle objects and scanned those objects for every snapshot. These operations kept data outside the Rust particle store. Rust now builds cell indices and calculates energy, canonical momentum, and species moments. This removes repeated object traversal without changing the collision or orbit laws. It is smaller than moving the complete application into Rust.

A temporary Rust allocation could grow WASM memory and detach shared JavaScript views. Caller-owned scratch space now holds the partition work. All buffers exist before shared views are created. Allocation-boundary tests check this invariant.

The browser had no admitted native artifact. It now loads a content-hashed WASM asset and checks its digest and embedded source bytes. The build rejects stale sources. Worker identity includes the binary and its Rust inputs. Release tests check retention and rollback. Node-only builds use the retained binary; Docker is not required. Rust changes require `npm run build:particles` with Cargo on PATH.

The isolated test worker lacked browser global constructors. Its fixture now inherits the native globals, as a real worker does. The radiation JSON fixture also widened its stopping-model string. Runtime validation and an explicit beam type preserve its values and make its contract check pass.

The browser CI sparse checkout omitted the Rust inputs needed by the new tests. It now includes the particle crate.

## Measurements

Each browser case used three trials per backend in fresh Chromium processes. Times include worker startup, module loading, integrity checks, simulation, and result transfer. RSS is the sampled sum for the browser process family. Shared pages can be counted more than once. It is not isolated solver memory.

| Case | TypeScript ms | Rust ms | Speedup | TS RSS MiB | Rust RSS MiB |
| --- | ---: | ---: | ---: | ---: | ---: |
| fixed128 | 76.2 | 64.6 | 1.18× | 292.4 | 295.0 |
| fixed512 | 166.8 | 105.0 | 1.59× | 305.0 | 296.8 |
| fixed2048 | 572.7 | 306.1 | 1.87× | 360.0 | 303.2 |
| adaptive512 | 199.2 | 122.1 | 1.63× | 306.6 | 297.8 |
| closed512 | 175.7 | 93.1 | 1.89× | 304.8 | 293.7 |
| collisionless512 | 81.7 | 51.2 | 1.60× | 295.1 | 296.2 |

All six browser comparisons passed. Native worker comparisons also passed for all six cases. Native simulation speedups range from 2.22× to 2.97×. Native times exclude browser loading and must not be compared directly with browser times. The smallest browser cases use slightly more RSS with Rust. WASM linear memory ranges from 1.125 to 2 MiB in these cases.

Accepted evidence is in `output/rust-browser-benchmark-v1/benchmark.json` and `output/rust-resident-partition-benchmark-v3/benchmark.json`. Raw trial outputs and source hashes are beside each report. Earlier native v2 timing overlapped verification jobs and is not used. Browser version: 159.0.8154.6. Node: 26.13.1. Platform: macOS arm64. These measurements are local results, not a claim about all devices.

## Correctness and checks

Comparisons cover complete recorded results, discrete event counts, random draws, conservation, partition order and volume, and final native particle state. Native numerical tolerances are relative 1e-10, absolute 1e-12, and velocity absolute 1e-8 m/s. This is numerical equivalence within tolerances, not bit identity or experimental physics validation.

Logs are in `output/rust-browser-verification-v1/`.

- `npm test`: 1,856 passed.
- `node --import tsx --test tests/native/*.test.ts`: 13 passed.
- `cargo +1.100.1 test --manifest-path scientific/rust-particles/Cargo.toml --locked`: 8 passed.
- `cargo +1.100.1 fmt --manifest-path scientific/rust-particles/Cargo.toml -- --check`: passed.
- Browser particle tests: 4 desktop and 4 phone passed. These include real emitted workers, unsupported modes, invalid input, missing and corrupt assets, recovery, and cancellation.
- Build admission and release-retention regressions passed in the full test set.
- `npm run typecheck`, `typecheck:tests`, `typecheck:infrastructure`, and `typecheck:boundaries`: passed.
- Focused benchmark/build script typecheck: passed.
- `npm run build`: passed; existing large-chunk warning remains.
- Changed-source ESLint: passed. Full `npm run lint` still reports 23 errors in untouched course, rendering, playback, and coupled-target code. This work does not resolve that separate baseline.
- `npm run build:particles`: passed; retained WASM matches the compiled bytes.
- A fresh build in a relocated crate produced identical WASM bytes. Linux CI has not run locally.

## Remaining scope

Source sampling, random streams, contact-time searches, and local-regime classification remain in TypeScript. UI and plotting also remain there. Contact logic stays in its checked implementation until profiling demonstrates a benefit from a port. The measured paths are faster; this does not establish that the project is fully optimized. No deployment was made.
