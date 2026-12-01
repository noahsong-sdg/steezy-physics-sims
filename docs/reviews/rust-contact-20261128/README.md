# Rust boundary and contact-time review — 2026-11-28

## Decision

Use the Rust contact solver in the resident particle path (v6).
Retain the TypeScript reference and the existing mode support boundaries.
The gain is substantial when many particles reach a wall. Runs with few contacts have similar speed.
The added scratch space has a fixed cost. This change does not reduce memory in every case.

## Problem and cause

The resident bulk step deferred possible boundary events to TypeScript.
That path built polynomial arrays and recursively allocated derivative and root arrays.
In simple terms, particles near a wall still returned to JavaScript for repeated contact searches.

The contact-heavy profile had 1,966 deferred boundary steps out of 51,200 particle steps.
Polynomial construction and root searches were visible in the CPU samples.
The profile is a path-selection check, not a precise estimate of total solver cost.
See `output/rust-contact-20261128/profile-contact.ts` and its CPU profile.

Rust now constructs the same degree-at-most-12 wall polynomial in fixed storage.
It uses reusable buffers for derivative-root isolation and bisection.
It reintegrates the full partial Boris step at each selected contact time.
It retains axial-first exact ties, first-contact selection, inward-launch rules, and explicit unresolved-grazing errors.
TypeScript retains the event loop, absorption, reflection, the four-event limit, source sampling, and output assembly.

This is the smallest useful numerical port: it removes recursive allocation without changing the integration method.
A chord intersection would change contact times. A new root method would need separate numerical qualification.
A larger event-loop rewrite would mix scheduling changes with the numerical port.

## Correctness and limits

- Targeted tests cover ballistic exits, periodic motion, zero-time launches, exact axial/wall ties, narrow crossings, tangencies, near misses, and earlier axial exits.
- Tests compare complete impact positions, velocities, elapsed time, and contact destination.
- 3,000 seeded near-wall and surface cases compare results and unresolved-contact error decisions with TypeScript.
- An independent circular-orbit solution gives second-order contact-time convergence over three step sizes. The finest error is below 20 ps.
- Complete native benchmark runs compare final particle arrays and all reported physical results. Browser runs compare all reported results and producing-code identity.
- A buffer test checks repeated calls, unchanged shared views, no WASM memory growth, invalid time, and disposal.

Numeric tolerances are recorded in the benchmark scripts. These full-run comparisons pass 1e-12 absolute plus 1e-10 relative tolerance.
Direct impact-state tests allow 1e-8 m/s absolute velocity error plus 1e-10 relative error.
The direct contact tests use a tighter time tolerance of 1e-14 times the step plus 1e-20 s.
These checks establish implementation agreement and numerical convergence for the tested cases.
They do not validate the physical device or add a new physical model.

## Browser measurements

Seven fresh Chromium processes per case and implementation, with rotated order.
Times include worker startup, module fetch, WASM initialization, simulation, and reply.
The old worker was built from commit `f7bce92`. All before/after/reference results matched within tolerance.
No other benchmark or test jobs ran during these trials.

| Case | TypeScript ms | Old Rust ms | New Rust ms | Less time vs old | New RSS MiB | RSS change MiB |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| contactClosed128 | 77.1 | 74.7 | 30.6 | +59.0% | 294.9 | -1.28 |
| contactOpen128 | 29.7 | 30.6 | 23.6 | +22.9% | 293.4 | +0.03 |
| default128 | 181.3 | 124.8 | 125.6 | -0.6% | 301.5 | +0.95 |
| fixed128 | 58.2 | 36.4 | 36.5 | -0.3% | 293.0 | -0.05 |
| fixed512 | 148.2 | 70.8 | 71.4 | -0.8% | 296.1 | +1.34 |
| fixed2048 | 529.4 | 197.7 | 195.9 | +0.9% | 302.8 | +0.25 |
| adaptive512 | 177.9 | 84.3 | 83.7 | +0.7% | 297.1 | +1.94 |
| closed512 | 141.3 | 69.2 | 68.9 | +0.4% | 293.1 | +1.19 |
| collisionless512 | 57.6 | 28.2 | 29.2 | -3.5% | 293.1 | +0.44 |

The contact-heavy closed case uses about 59% less request time; the open case uses about 23% less.
The other cases range from about 1% less to 4% more request time. Small changes at this scale do not establish a general speed gain.
The default case is about 0.6% slower in request time and about 0.6% faster in simulation time.
The larger 2,048-particle case remains about 2.7 times as fast as TypeScript for a complete request.

RSS is the sum of browser-family process RSS, sampled every 50 ms. Shared pages can be counted more than once.
It is a process-level measurement, not an exact allocation count. The observed changes range from about -1.3 to +1.9 MiB.
WASM linear memory increases by 128–192 KiB, depending on allocation/page boundaries.
The exact root scratch allocation is 160 KiB, plus 184 bytes for input, output, and controls.
The retained WASM file grows from 104,361 to 144,973 bytes.

The scratch bound includes roundoff candidates, not only true polynomial roots.
With m critical candidates there can be at most m+2 cut candidates and m+1 crossing candidates.
Thus C(1)=1 and C(d)=2*C(d-1)+3. C(12)=8,189; recursive degrees 1 through 11 require at most 8,155 entries.
The top roots, stationary roots, and recursive scratch buffers have 8,192, 4,096, and 8,192 entries respectively.
All are allocated before shared particle views. Contact calls allocate no Rust heap storage.

## Native measurements and evidence

Three fresh processes per implementation and case, with rotated order within each run.
The old and new benchmark batches ran sequentially. These results have more timing drift than the interleaved browser trials.
The new contact-heavy closed simulation took 15.8 ms, compared with 61.2 ms before and 78.1 ms for TypeScript in the new batch.
The open simulation took 8.7 ms, compared with 16.7 ms before and 22.5 ms for TypeScript.
All eight cases matched the reference, including final particle states.
Native peak RSS was about 80–86 MiB. It did not show a consistent memory reduction.

Raw evidence is under `output/rust-contact-20261128/` (local, ignored by Git):
`native-before/`, `native-after/`, `browser-interleaved/`, `baseline-browser-assets/`, `profile/`, and `checks.json`.
Reports retain per-trial results, source snapshots or hashes, runtime versions, and worker hashes.
The archive path and baseline commit are recorded in `baseline.json`.

## Verification

The final command results are recorded in `checks.json`.
The app build is recorded in `build.log`; Rust unit tests are recorded in `rust-tests.log`.
The focused orbit, transport, native, and build-admission run passed 39 tests before the added buffer test.
The final gate passed:

- `npm test`: 1,857 tests.
- `node --import tsx --test tests/native/*.test.ts tests/rust-particle-build.test.ts`: 27 tests.
- `cargo +1.100.1 test --manifest-path scientific/rust-particles/Cargo.toml`: 11 tests.
- `npm run lint`.
- `npm run typecheck`, `typecheck:tests`, `typecheck:infrastructure`, and `typecheck:boundaries`.
- A strict NodeNext type check of the five touched TypeScript scripts and the new contact test (`script-types.log`).
- `cargo +1.100.1 fmt --manifest-path scientific/rust-particles/Cargo.toml -- --check`.
- `npm run build` (the existing large-chunk warning remains).
- `PLAYWRIGHT_BASE_URL=http://127.0.0.1:4173 npx playwright test e2e/rust-particles.spec.ts`: eight desktop and phone checks.
- `git diff --check`.

Review found no persisted-data migration or change to the physical result schema.
The v6 backend name and binary/source hashes identify the new implementation.
The new Rust files are included in source admission and worker identity.
The adapter retains explicit errors and frees its buffers on disposal.
The unsafe export requires aligned, non-overlapping buffers; the JavaScript adapter supplies them.
No new network, credential, or external-write path was added.
