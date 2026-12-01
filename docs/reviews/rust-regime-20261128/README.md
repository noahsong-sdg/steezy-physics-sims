# Rust local-regime review — 28 November 2026

## Result and scope

The resident backend now calculates per-cell species counts, charge sums, mean velocities, and unbiased residual temperatures in Rust. These calculations form the particle sampler for local-regime diagnostics. The TypeScript object-based sampler remains available as the reference.

Screening, coupling, encounter formulas, thresholds, status, and reason text remain shared TypeScript calculations. They use the small species summaries. The particle scans no longer run in JavaScript on the supported resident path. This change does not establish experimental validation or move every diagnostic formula into Rust.

## Problem and fix

Each recorded snapshot converted native cell indices into arrays of particle objects. It then built species groups and scanned their velocities repeatedly. In simple terms, JavaScript rebuilt information that Rust could calculate from its own particle store.

Rust now reads the current Cartesian partition and writes a compact species summary. It uses a 17-value output buffer, reused for every cell. The added buffer requires 136 bytes. Rust uses stack storage for at most two physical species. It does not allocate or grow WASM memory during sampling.

Both samplers remove each species mean flow and use the same unbiased variance denominator, 3(N−1). Identity uses mass and charge. Equal physical identities merge, even when they came from different source labels. Group order follows first appearance. A species with fewer than four representatives leaves its entire cell unresolved. Charge screening remains available for such cells.

This split removes the measured particle work without a second implementation of the diagnostic rules. Moving those rules too would duplicate branch and reason logic. It would also require separate numerical qualification near thresholds. The current fix keeps that policy in one place.

All buffer allocations occur before particle views. The adapter copies each summary into ordinary JavaScript values before the next cell overwrites the buffer. Sampling rejects an unbound kernel, pending collision, disposed kernel, or axisymmetric sampling request. It expires previous partition views. The existing collisionless ring path remains unchanged.

## Correctness evidence

The direct comparisons cover drift removal, zero spread, cooled cells, sparse minorities at three and four representatives, merged identities, unequal charges, and first-appearance order. They also cover multiple cells, inactive particles, empty populations, analytic reference peaks, fixed and adaptive partitions, and ordered reason text. Allocation-size checks cover 1, 3, 4, 255, 256, 257, and 4,097 particles. Guards cover pending commits, disposal, stale views, and the two-species boundary.

The complete native before/after saved results and final particle states are exactly equal in all 18 trial comparisons. Browser comparisons check complete result trees against TypeScript and the previous worker. Numerical limits remain relative 1e-10 and absolute 1e-12. Native final-velocity comparisons allow an additional absolute 1e-8 m/s. Status, reason order, counts, and null values must match. Existing seeded trajectories and three time-step refinements also pass.

## Browser measurements

The baseline is commit `7381ca4`, resident v4. The new backend is resident v5. Each accepted case has seven fresh Chromium trials per backend. Order rotates across TypeScript, previous Rust, and new Rust. No verification jobs ran during the benchmark.

Round-trip time includes worker startup, loading, integrity checks, calculation, and result transfer. These are real emitted worker tests on a blank page. They do not measure rendering frame rate. The default case uses the full app default duration, 2e-4 s. Other cases use 2e-5 s.

| Case | TypeScript ms | Prior Rust ms | New Rust ms | Speedup over prior | Speedup over TypeScript |
| --- | ---: | ---: | ---: | ---: | ---: |
| default128 | 166.8 | 119.3 | 115.8 | 1.03× | 1.44× |
| fixed128 | 55.5 | 35.7 | 34.3 | 1.04× | 1.62× |
| fixed512 | 135.6 | 75.4 | 64.4 | 1.17× | 2.11× |
| fixed2048 | 474.0 | 219.1 | 179.4 | 1.22× | 2.64× |
| adaptive512 | 169.1 | 90.6 | 81.8 | 1.11× | 2.07× |
| closed512 | 134.3 | 75.2 | 66.3 | 1.13× | 2.03× |
| collisionless512 | 57.2 | 38.8 | 28.0 | 1.39× | 2.04× |

The larger cases take about 10–28% less time than the previous Rust worker in this run. The full default case improves by about 3%. The short 128-particle result is not a stable gain: the preceding seven-trial batch was about 4% slower overall, but about 5% faster in its calculation phase. Earlier cold loading also varied. No consistent small-case gain is claimed. The retained native path gives larger-case gains without size-based backend rules.

RSS is the sampled sum for the browser process family. Shared pages can be counted more than once. The sampler reads every 50 ms, so brief peaks can be missed. Small differences do not establish a memory reduction.

| Case | TypeScript RSS MiB | Prior Rust RSS MiB | New Rust RSS MiB | WASM MiB |
| --- | ---: | ---: | ---: | ---: |
| default128 | 300.3 | 300.5 | 300.2 | 1.125 |
| fixed128 | 291.4 | 293.2 | 292.7 | 1.125 |
| fixed512 | 305.3 | 296.7 | 294.7 | 1.312 |
| fixed2048 | 359.1 | 306.5 | 302.2 | 2.000 |
| adaptive512 | 305.7 | 296.9 | 296.3 | 1.312 |
| closed512 | 304.4 | 293.8 | 292.0 | 1.312 |
| collisionless512 | 295.0 | 295.4 | 292.9 | 1.312 |

WASM linear memory is unchanged in these cases. Browser RSS is slightly lower than the prior worker. The largest case differs by about 1.4%; this is a small local observation.

## Native process measurements

Each case has three trials in fresh Node processes per backend. Before and after batches ran without competing verification jobs. These times exclude browser loading and are not interchangeable with browser times. The smallest case regressed by about 5%; larger cases improved.

| Case | Prior Rust ms | New Rust ms | Incremental speedup | TypeScript RSS MiB | New Rust RSS MiB |
| --- | ---: | ---: | ---: | ---: | ---: |
| fixed128 | 29.88 | 31.29 | 0.95× | 80.7 | 81.8 |
| fixed512 | 107.48 | 72.24 | 1.49× | 106.7 | 84.6 |
| fixed2048 | 311.08 | 190.99 | 1.63× | 202.0 | 85.8 |
| adaptive512 | 102.33 | 74.91 | 1.37× | 107.6 | 84.2 |
| closed512 | 82.68 | 53.48 | 1.55× | 105.8 | 81.8 |
| collisionless512 | 30.20 | 16.59 | 1.82× | 87.6 | 82.9 |

Accepted browser evidence is `output/rust-regime-20261128/browser-default-seven/benchmark.json`. Earlier three-trial and seven-trial checks are retained beside it. Native evidence is `native-before/benchmark.json` and `native-after/benchmark.json`. Raw replies, source copies, baseline build inputs, baseline browser assets, binary hashes, and the exact-equality result are retained under the same output directory.

Browser: 159.0.8154.6. Node: 26.13.1. Platform: macOS arm64. These results do not establish performance on all devices.

## Verification

Logs are under `output/rust-regime-20261128/`.

- `npm test`: 1,857 tests passed.
- `node --import tsx --test tests/native/*.test.ts tests/rust-particle-build.test.ts`: 21 tests passed.
- `cargo +1.100.1 test --locked --manifest-path scientific/rust-particles/Cargo.toml`: ten tests passed.
- `cargo +1.100.1 fmt --manifest-path scientific/rust-particles/Cargo.toml -- --check`: passed.
- `npm run lint`: passed.
- `npm run typecheck`: passed, including worker contracts.
- `npm run typecheck:tests`: passed.
- `npm run typecheck:infrastructure`: passed.
- `npm run typecheck:boundaries`: passed.
- Focused benchmark/build script and native regime test typechecks: passed.
- `npm run build:particles`: passed. The retained artifact includes the new Rust source.
- `npm run build`: passed; the existing large-chunk warning remains.
- Emitted worker tests: four desktop and four phone checks passed. The log is `browser-tests.log`.

No deployment was performed. Unrelated Antares changes remain separate.
