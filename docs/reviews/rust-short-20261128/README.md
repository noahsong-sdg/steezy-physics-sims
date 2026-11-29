# Short-run startup review — 2026-11-28

## Reproduce before changing numerical code

The previous v8 comparison recorded three short-request regressions.
A second comparison used 15 rotated trials per implementation and case, in fresh Chromium processes.
It compared v7 (`1039101`) with unchanged v8 (`ed0b670`) and TypeScript.
The earlier regressions did not repeat at the same size.

| Case | v7 request ms | v8 request ms | v7 init ms | v8 init ms | v7 simulation ms | v8 simulation ms |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| contactClosed128 | 49.5 | 49.9 | 8.3 | 8.5 | 25.3 | 25.3 |
| contactOpen128 | 38.0 | 38.0 | 8.6 | 8.5 | 13.7 | 13.6 |
| closed512 | 114.9 | 108.1 | 8.2 | 8.4 | 91.1 | 84.2 |

Contact-request medians were equal or within 0.4 ms. The closed-cell request was faster with v8.
This does not establish a persistent numerical regression in those cases.
It also does not prove that every earlier difference was random noise.
Timing varies with process startup, scheduling, and compilation.

The Rust binary remains unchanged in this update. Its existing numerical gains and domain checks are retained.
No result schema, integration equation, collision law, or partition method changes.

## Execution path and root cause

For a supported native request, the worker dynamically imported the resident loader.
Only after that import completed did the loader fetch the WASM binary.
In simple terms, two independent network requests waited for one another.
The asset URL is known at build time, so that dependency is unnecessary.
A standard `new URL(..., import.meta.url)` expression lets Vite emit the asset URL and keeps the worker importable in Node tests.

The worker now starts both requests after model validation and backend selection.
`Promise.all` waits for the module and response before passing the response to the loader.
The loader retains the HTTP status check, binary SHA-256 check, and embedded-source check.
The binary must pass its integrity check before instantiation, as before.
A loading error remains an error. It does not select another solver.

This removes a serial dependency without changing numerical code or adding a cache.
An instance cache would require additional lifetime and isolation rules.
Removing integrity checks would weaken an existing boundary.
This change requires neither alternative.

## Regression checks

A browser test holds the loader-module request open.
It requires the WASM request to start before the module is released.
The test failed on the old build and passed on the parallel-fetch build.
The completed reply must still use Rust and contain no error.

A second test checks that TypeScript, unsupported modes, and invalid requests do not fetch WASM.
Existing tests cover missing and corrupt binaries, worker termination during loading, and recovery.
Full numerical comparisons retain all reported results and code identity checks.

The first full gate exposed two Node-test issues. A Vite-only `?url` import cannot load directly in Node.
The final implementation uses the standard URL expression instead.
Three test surfaces also replaced `self` with a plain object that lacked standard typed-array constructors.
The TSX module parser uses these constructors when it rewrites dynamic imports.
Those surfaces now inherit from `globalThis`, as the existing worker test already did.
The 29 affected worker tests pass after these corrections. The tests still invoke the actual worker handler.

## Evidence and method

Local raw evidence is under `output/rust-short-20261128/`.
`baseline.json` records the v8 archive path and commit.
`reproduction/` retains the 15-trial v7/v8 comparison. Its old assets are retained in `reproduction-v7-assets/`.
`overlap-red.log` and `overlap-green.log` record the blocked-module regression test.
`browser-final-verified/` retains the final comparison. `browser-interleaved/` retains the first parallel-fetch comparison.
The final comparison uses nine fresh processes per implementation and case, with rotated order.
It compares TypeScript, serial-fetch v8, and parallel-fetch v8 in 270 complete requests.
No other benchmarks or tests from this task run during timing.

## Final browser comparison

All 270 requests matched the TypeScript reference within 1e-12 absolute plus 1e-10 relative tolerance.
All new results also matched serial-fetch v8. Discrete counts and categorical outputs matched exactly.
The Rust binary SHA-256 is identical before and after; `binary-identity.json` records it.

Case suffixes give representatives per species. Each case has two species.
Most cases cover 20 microseconds. The default and long collisionless cases cover 200 microseconds.
Runtime: Node 26.13.1 and Chromium 159.0.8154.6 on macOS arm64.

| Case | TypeScript request ms | Serial Rust request ms | Parallel Rust request ms | Serial init ms | Parallel init ms | RSS change vs serial Rust MiB | RSS change vs TS MiB |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| collisionless2048 | 893.0 | 193.6 | 193.4 | 8.5 | 7.6 | +0.50 | -63.05 |
| contactClosed128 | 131.6 | 50.4 | 49.1 | 8.8 | 7.2 | +0.25 | -5.73 |
| contactOpen128 | 50.3 | 38.8 | 37.8 | 8.7 | 7.4 | +0.12 | +0.62 |
| default128 | 305.1 | 195.4 | 192.9 | 8.9 | 7.5 | -0.09 | -3.86 |
| fixed128 | 98.3 | 57.0 | 55.2 | 8.3 | 7.1 | -0.02 | -0.20 |
| fixed512 | 240.9 | 105.4 | 104.3 | 8.3 | 7.1 | +0.41 | -12.44 |
| fixed2048 | 846.1 | 288.1 | 287.9 | 8.6 | 7.4 | -0.42 | -64.25 |
| adaptive512 | 303.8 | 137.2 | 135.8 | 8.8 | 7.8 | +0.83 | -11.56 |
| closed512 | 240.5 | 108.6 | 107.0 | 8.2 | 7.2 | +0.16 | -11.25 |
| collisionless512 | 99.4 | 46.1 | 44.3 | 8.8 | 7.6 | +0.05 | -5.97 |

Initialization medians decreased by 0.9–1.6 ms across all ten cases.
All ten request medians decreased by 0.2–2.5 ms in the final comparison.
The closed-contact request used 2.6% less time, from 50.4 to 49.1 ms.
The open-contact request used 2.6% less time, from 38.8 to 37.8 ms.
The default request used 1.3% less time, from 195.4 to 192.9 ms.
Simulation medians vary slightly despite the unchanged binary. This is evidence of timing variation, not a new numerical algorithm.

The first parallel-fetch build also completed 270 requests with matching results.
Its initialization medians decreased by 1.0–2.2 ms. Nine request medians decreased by 0.6–3.2 ms; closed contact increased by 0.1 ms.
That build used a Vite-only asset import. The final build uses the standard URL expression for Node compatibility.
Retain both comparisons; do not claim a guaranteed improvement for every short request.

All measured final Rust request medians remain faster than TypeScript.
For example, the large fixed-cell case is about 2.9 times as fast; the long collisionless case is about 4.6 times as fast.
These are measurements from one machine. They do not guarantee the same gain for a different network or browser.

WASM linear memory size is unchanged in every case.
Median browser-family RSS changes against serial Rust range from about -0.4 to +0.8 MiB.
Against TypeScript, final Rust medians range from 64.3 MiB lower to 0.6 MiB higher.
RSS sums process resident memory, sampled every 50 ms. Shared pages can be counted more than once.
These differences do not establish a process-memory reduction from this change.
No persistent cache, new particle buffer, or Rust allocation was added.

## Decision

Retain parallel fetching. It removes a verified wait dependency while preserving source and binary validation.
The original short-run numerical regressions did not repeat consistently, so they do not justify reverting the Rust kernel work.
Do not claim that every short request is now faster. Continue to separate startup time from simulation time in future comparisons.

## Verification

Exact final commands and exit codes are recorded in `output/rust-short-20261128/final-checks.json`.
The final app build is recorded in `build-final.log`.
The initial build and first timing comparison remain available for audit.
- `npm test`: 1,857 tests passed.
- `npm run lint`: passed.
- `npm run typecheck`: passed, including the worker contracts.
- `npm run typecheck:tests`: passed.
- `npm run typecheck:infrastructure`: passed.
- `npm run typecheck:boundaries`: passed.
- `node --import tsx --test tests/native/*.test.ts tests/rust-particle-build.test.ts`: 31 tests passed.
- `PATH="$HOME/.cargo/bin:$PATH" cargo +1.100.1 test --manifest-path scientific/rust-particles/Cargo.toml`: 12 tests passed.
- `PLAYWRIGHT_BASE_URL=http://127.0.0.1:4173 npx playwright test e2e/rust-particles.spec.ts`: 14 tests passed on desktop and phone.
- `npm run build`: passed. The existing large-chunk warning remains.
- `git diff --check`: passed.

## Changed-path review

Model validation and backend selection still precede native loading.
The standard asset URL resolves to the emitted WASM file in the final browser build.
`Promise.all` observes both request failures. Instantiation still follows the integrity check.
Source admission, per-request instance disposal, and the explicit error reply remain in place.
There is no new external write, credential handling, result schema, or data migration.
There are no known correctness or compatibility gaps in this changed path.
The timing results do not constitute new validation of the physical model.
