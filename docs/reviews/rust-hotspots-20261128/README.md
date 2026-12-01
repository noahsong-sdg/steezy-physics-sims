# Rust hotspot review — 2026-11-28

## Problem and execution path

The resident Rust bulk step already checks and advances every particle.
It returned one flag per particle. TypeScript then scanned every particle to read those flags.
In simple terms, most particles completed their step in Rust but still needed a second visit from JavaScript.

A short collision run identified Rust collision and partition routines as major costs.
A longer collisionless profile used 12 runs with 2,048 representatives per species and duration 0.2 ms.
The JavaScript `simulateDoublewell` function accounted for 1,389 of 3,271 samples.
The Rust bulk step accounted for at least 1,255 samples across its compiled locations.

After the change, the same repeat profile recorded 31 samples in `simulateDoublewell`, out of 1,753 samples.
Rust accounted for 1,480 samples. The bulk step is now the largest cost in that profile.

These are CPU samples, not exact operation timings. The JavaScript function contains more than the particle scan.
Tracing the function showed the redundant scan after each Rust bulk step.

## Change and choice

Rust now emits a compact list of active boundary candidates during its existing particle loop.
The TypeScript event loop visits only those indices. The pure TypeScript reference keeps its existing scan.
The list retains ascending particle order. It includes every particle deferred by the existing conservative travel bounds.
It excludes inactive particles. A zero count excludes stale entries from a previous step.

The long collisionless benchmark has 3,471 boundary candidates and 5,126,949 bulk particle steps in both versions.
The old JavaScript loop visited more than eight million entries, including inactive particles. The new loop visits only those 3,471 candidates.

This change uses the existing output storage, with one additional 8-byte count field.
It creates no additional particle-sized buffer and performs no Rust heap allocation during a step.
The adapter allocates all buffers before shared particle views.
The candidate view expires at the next advance call. Contact calls do not modify it.

This is a focused removal of duplicate work at the language boundary.
Moving the entire event scheduler would add scope without removing another full ensemble scan.
The integration method, contact polynomial, reflection rules, collision order, random draws, and report schema remain unchanged.
The internal layout of the advance output changes. The v7 backend name and exact source/binary admission identify the new layout.
Old source or binary pairs are rejected by the existing admission check.

## Correctness

A regression test checks ordered candidate indices, inactive particles, an empty ensemble, and periodic axial motion.
It checks a nonempty batch followed by an empty batch, then another nonempty batch.
It checks cumulative counters, shared particle storage, and WASM memory size across these steps.
Existing full trajectory tests compare observed particle positions, velocities, active states, and reported results with TypeScript.
The independent contact-time convergence and grazing-contact tests remain in the test set.

## Measurements

The baseline is commit `b69198b`. Raw local evidence is under `output/rust-hotspots-20261128/`.
The baseline archive path is recorded in `baseline.json`.
Native reports include final particle arrays, all physical results, source snapshots, hashes, and per-trial measurements.
Browser reports retain every trial, worker hashes, source identity, and all reported physical results.
Timing jobs run without other benchmark or test jobs.

## Browser results

Seven fresh Chromium processes per case and implementation, with rotated order: 210 complete requests.
Every result from the new Rust kernel matched TypeScript within 1e-12 absolute plus 1e-10 relative tolerance.
Every result from the new Rust kernel also matched the old Rust worker. Counters and categorical outputs matched exactly.
Runtime: Node v26.13.1, Chromium 159.0.8154.6, macOS.
Times include worker startup, initialization, simulation, and reply.

| Case | TypeScript ms | Old Rust ms | New Rust ms | Less time vs old | New RSS MiB | RSS change MiB |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| collisionless2048 | 894.8 | 246.6 | 208.9 | 15.3% | 312.3 | -2.50 |
| contactClosed128 | 130.7 | 50.6 | 50.4 | 0.4% | 289.4 | -5.86 |
| contactOpen128 | 51.0 | 39.4 | 39.4 | 0.0% | 291.6 | -3.17 |
| default128 | 305.5 | 208.2 | 205.3 | 1.4% | 296.9 | -4.02 |
| fixed128 | 100.5 | 61.6 | 60.2 | 2.3% | 291.8 | -1.92 |
| fixed512 | 246.1 | 116.3 | 114.3 | 1.7% | 292.4 | -3.64 |
| fixed2048 | 844.2 | 319.2 | 313.8 | 1.7% | 295.9 | -7.30 |
| adaptive512 | 300.4 | 144.1 | 141.6 | 1.7% | 294.4 | -2.50 |
| closed512 | 240.4 | 115.5 | 115.0 | 0.4% | 291.9 | -0.98 |
| collisionless512 | 97.7 | 48.5 | 44.9 | 7.4% | 288.2 | -5.08 |

The long collisionless case uses 15.3% less request time and 16.4% less simulation time than the old Rust version.
It completes a request about 4.3 times as fast as TypeScript.
The shorter collisionless case uses 7.4% less request time.
Other cases range from unchanged to about 2.3% less request time. These small changes do not establish a broad speed gain.

Median browser-family RSS decreased by about 1.0–7.3 MiB in these trials.
RSS sums process resident memory, sampled every 50 ms. Shared pages can be counted more than once.
These observations do not identify the exact cause or guarantee the same memory reduction on other machines.
WASM linear memory size was unchanged in every case. The exact new buffer cost is eight bytes per kernel.
The retained WASM file grew from 144,973 to 145,256 bytes.

## Native results

Each case uses three fresh processes per implementation, with rotated order.
Old and new batches ran sequentially. Use the interleaved browser comparison for the main incremental timing result.
All nine cases matched TypeScript, including full final particle arrays.

The long collisionless simulation took 199.9 ms, compared with 237.7 ms before and 2,696.7 ms for TypeScript in the new batch.
Its median peak process RSS decreased from 98.5 to 92.7 MiB.
Other native cases have mixed incremental timings. Both Rust and TypeScript varied between the sequential batches.
Raw reports retain these results, including regressions. They are not removed from the evidence.

## Remaining costs

Rust routines account for most samples after this change.
The collisionless profile is dominated by the native bulk step, including input checks and conservative travel bounds.
The collision profile shows native pair scattering and cell partitioning as major costs.
Those paths require changes to Rust algorithms or data layout, rather than another TypeScript port.

Source sampling, event scheduling, diagnostic classification, and report construction still use TypeScript.
These profiles do not support a broad rewrite of those smaller paths.

Nanbu scattering and axisymmetric mode also remain outside resident-kernel support.
This change does not add physical models or establish experimental validation.

## Verification

Final command results are recorded in `output/rust-hotspots-20261128/checks.json`.
The app build is recorded in `build.log`; Rust unit tests are recorded in `rust-tests.log`.
The final gate passed:

- `npm test`: 1,857 tests.
- `node --import tsx --test tests/native/*.test.ts tests/rust-particle-build.test.ts`: 28 tests.
- `cargo +1.100.1 test --manifest-path scientific/rust-particles/Cargo.toml`: 11 tests.
- `npm run lint`.
- `npm run typecheck`, `typecheck:tests`, `typecheck:infrastructure`, and `typecheck:boundaries`.
- A strict NodeNext type check of the two touched benchmark scripts and native resident test. The exact command is in `checks.json`.
- `cargo +1.100.1 fmt --manifest-path scientific/rust-particles/Cargo.toml -- --check`.
- `npm run build` (the existing large-chunk warning remains).
- `PLAYWRIGHT_BASE_URL=http://127.0.0.1:4173 npx playwright test e2e/rust-particles.spec.ts`: eight desktop and phone checks.
- `git diff --check`.

Review traced candidate generation, count reset, event consumption, cumulative statistics, allocation, and disposal.
It found no persisted-data migration or physical-result schema change.
The source-admission check prevents an old binary from supplying the new internal output layout.
No new network, credential, or external-write path was added.
