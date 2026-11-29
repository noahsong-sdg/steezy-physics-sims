# Rust kernel review — 2026-11-28

## Scope and evidence

The baseline is commit `1039101`. The resident backend changes from v7 to v8.
The work covers bulk steps, Takizuka–Abe scattering, and fixed Cartesian cell partitioning.
The TypeScript reference, public physical-result schema, and support boundaries remain unchanged.

The complete fixed-cell profile showed Rust partitioning, pair scattering, and bulk steps among the main costs.
The previous long collisionless profile also identified the Rust bulk step as the main remaining cost.
Raw evidence is under `output/rust-kernels-20261128/`.
The baseline archive path and commit are recorded in `baseline.json`.

## Bulk steps

The bulk loop used scaled vector norms for every speed and radius in conservative travel bounds.
Scaling requires extra divisions, even for ordinary finite values.
In simple terms, each ordinary vector used the method needed for extreme vectors.

The new bound norm uses the square root of the sum of squares when that sum is normal and finite.
Zero, subnormal, and overflowing sums retain the scaled norm.
Only conservative bulk travel bounds use the fast path. Contact and grazing geometry retain the scaled norm.
The 64-epsilon wall margin remains. The integration equations remain unchanged.

For normal sums, direct products, additions, and square root introduce a few rounding units of relative error.
The conservative margin covers this error when the bound can exclude a wall hit.
A 629-scale regression test compares the fast norm with the scaled reference, including extreme values.
The maximum allowed relative difference is four machine epsilon. Existing near-wall deferral tests remain in place.

This change removes ordinary-case work while retaining the extreme-value method.
Removing finite-state validation would weaken a real boundary because callers hold writable particle views.
No validation was removed from the bulk path.

## Collision scattering

Resident collisions packed a 16-value array for every pair and called the generic batch routine.
That routine repeated batch-shape and control checks for a one-pair batch.
In simple terms, every pair carried another copy of the same density, Coulomb logarithm, and time step.

The copying adapter and resident path now share one private pair routine.
Each caller validates batch lengths, phase, and control values before the pair loop.

The generic caller validates all finite inputs first. The resident caller checks finite state values before each pair call.
The resident path packs 13 pair values and passes the batch controls separately.
Every pair retains mass, charge, finite-state, metadata, and uniform-draw checks.
The scattering law, operation order, basis construction, and random draw order remain unchanged.

This is a focused removal of repeated validation and packing.
It preserves one implementation of the scattering equations.
A separate resident scattering law would duplicate the numerical code and increase the risk of drift.

Combined sine/cosine evaluation and a direct basis norm were also tested.
Their isolated timing changes were below one percent. Both changes were removed.
They are not part of the accepted implementation.

## Cell partitioning

The fixed-cell path first validated positions and filled an active-index list.
It then replaced that same scratch space with cell assignments during a second full scan.
In simple terms, it built a list that it did not use.

Fixed-cell assignment now checks finite positions during its existing assignment pass.
The unused collection pass is removed. Cell keys, first-seen order, member order, clipped volumes, and hashing remain unchanged.
Adaptive partitioning retains its index collection and cylinder checks because it uses them for recursive subdivision.

This removes the unused pass without adding a cache or changing the partition method.
No new particle-sized buffer or heap allocation is required.
An error can leave internal output scratch incomplete. The caller does not consume that output after an error.
A recovery test checks valid partition results after each invalid-position request.

## Isolated measurements

The accepted comparison uses seven alternating before/after fresh process pairs per path.
Each process makes 100 warm-up calls and 2,000 timed calls.
Bulk and partition tests use 4,096 particles; the collision test uses a 256-particle cell.
`micro.ts`, `micro-accepted.json`, and `micro-provenance.json` retain the setup, samples, source hashes, and binary hashes.
These measurements include the JavaScript adapter call. They do not measure the Rust function alone.

| Path | Old Rust ms | New Rust ms | Less time | New WASM bytes |
| --- | ---: | ---: | ---: | ---: |
| bulk | 88.57 | 79.82 | +9.9% | 2228224 |
| scatter | 57.58 | 52.07 | +9.6% | 1376256 |
| fixed | 104.92 | 100.01 | +4.7% | 2228224 |
| adaptive | 162.07 | 163.45 | -0.9% | 2228224 |

The retained changes reduce isolated bulk, scattering, and fixed-partition time by about 10%, 10%, and 5% respectively.
Adaptive partition time changed by less than one percent. This does not establish an improvement or regression.
WASM memory size was unchanged in every isolated case. Process RSS medians differed by less than 0.4 MiB.
No new persistent buffers or Rust heap allocations were added.
The retained WASM file grew from 145,256 to 145,932 bytes.

## Complete runs

The native comparison uses three fresh processes per implementation and case.
The old and new batches run sequentially. Timing drift is visible in their TypeScript references.
All nine cases match TypeScript, including the complete final particle arrays and reported physical results.
Case suffixes give representatives per species. Each case has two species.
Most runs cover 20 microseconds; default128 and collisionless2048 cover 200 microseconds.

The browser comparison uses seven fresh processes per implementation and case, with rotated order.
It compares the TypeScript reference, old Rust, and new Rust in 210 complete requests.
Runtime: Rust 1.100.1, Node 26.13.1, Chromium 159.0.8154.6, macOS arm64.

All 210 browser results matched the reference within 1e-12 absolute plus 1e-10 relative tolerance.
Each new Rust result also matched the old Rust worker. Discrete counts and categorical outputs matched exactly.
All native resident statistics matched the baseline exactly in all trials, including bulk/boundary counts and WASM memory size.

| Case | TypeScript request ms | Old Rust ms | New Rust ms | Less request time | Less simulation time | RSS change MiB |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| collisionless2048 | 612.4 | 138.8 | 129.7 | +6.6% | +7.9% | +0.38 |
| contactClosed128 | 78.7 | 29.8 | 31.0 | -4.0% | -2.6% | +0.08 |
| contactOpen128 | 30.7 | 23.6 | 25.6 | -8.5% | -2.4% | -0.23 |
| default128 | 194.7 | 130.6 | 129.7 | +0.7% | +5.3% | -0.39 |
| fixed128 | 66.4 | 43.7 | 43.0 | +1.6% | +6.8% | -0.52 |
| fixed512 | 156.7 | 74.0 | 69.5 | +6.1% | +8.5% | +0.50 |
| fixed2048 | 561.9 | 208.2 | 185.5 | +10.9% | +11.3% | +0.95 |
| adaptive512 | 214.3 | 98.2 | 91.3 | +7.0% | +5.8% | +0.08 |
| closed512 | 155.7 | 82.1 | 85.3 | -3.9% | +3.7% | -0.23 |
| collisionless512 | 66.9 | 32.7 | 32.2 | +1.5% | -7.5% | +0.09 |

The large fixed-cell case uses 10.9% less request time and 11.3% less simulation time than the previous Rust version.
It completes a request about 3.0 times as fast as TypeScript.
The long collisionless case uses 6.6% less request time and completes a request about 4.7 times as fast as TypeScript.
The default case uses 5.3% less simulation time, but request time changes by less than one percent.

Three short requests regress: contact-closed by 1.2 ms, contact-open by 2.0 ms, and closed512 by 3.2 ms.
Startup and scheduling contribute to total request time. These results do not prove an exact cause for each change.
The short collisionless simulation is also 1.0 ms slower, although its total request is slightly faster.
The change does not improve every case. All measured Rust request medians remain faster than TypeScript.

Browser-family RSS changes range from about -0.5 to +1.0 MiB.
RSS sums process resident memory, sampled every 50 ms. Shared pages can be counted more than once.
These small differences do not establish a consistent process-memory gain.
WASM linear memory size was unchanged in all browser cases.

The recommendation is to retain v8 for the existing supported resident path.
The larger cases show useful gains without added persistent memory or a change to the physical model.
Keep the short-run regressions visible. Further tuning must include startup costs and complete requests.

## Verification and limits

The final commands and exit codes are recorded in `output/rust-kernels-20261128/checks.json`.
The app build is recorded in `build.log`.
New tests cover norm scales and extreme values, scattering-axis ties, angular limits, invalid partition positions, and invalid shared velocities.
The partition test checks recovery and rejection of old member views after a failed call.
The pair test checks that invalid velocity data does not commit changes to other particles.
Existing trajectory, step-refinement, independent contact-convergence, energy, momentum, and RNG-count tests remain in the test set.

These checks establish numerical implementation agreement for the tested cases.
They do not establish experimental validation or a complete model of the device.
Nanbu scattering and axisymmetric resident support are unchanged.
The final gate passed:

- `npm test`: 1,857 tests.
- `node --import tsx --test tests/native/*.test.ts tests/rust-particle-build.test.ts`: 31 tests.
- `cargo +1.100.1 test --manifest-path scientific/rust-particles/Cargo.toml`: 12 tests.
- `npm run lint`.
- `npm run typecheck`, `typecheck:tests`, `typecheck:infrastructure`, and `typecheck:boundaries`.
- `cargo +1.100.1 fmt --manifest-path scientific/rust-particles/Cargo.toml -- --check`.
- `npm run build` (the existing large-chunk warning remains).
- `PLAYWRIGHT_BASE_URL=http://127.0.0.1:4173 npx playwright test e2e/rust-particles.spec.ts`: eight desktop and phone checks.
- `git diff --check`.

Review traced both callers of the shared pair routine, retained validation, and all three collision phases.
It also traced norm bounds, partition failure/recovery, expired member views, and shared-buffer lifetime.
No persisted-data migration, new network path, or credential access is introduced.
Source admission and worker identity include all changed Rust files and the rebuilt binary.
