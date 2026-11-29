# Fixed-cell scan review — 2026-11-28

## Scope and execution path

The baseline is commit `5cbccb4`. The resident backend changes from v8 to v9.
This update changes two fixed-cell scan loops. It does not change the TypeScript reference or the collision equations.

The worker selects the resident kernel for supported Cartesian-cell runs.
`simulateDoublewell` requests a partition before cell collisions and local-regime samples.
The Rust partition function assigns active particles to cell keys, computes cell offsets, and writes ordered member indices.
Both fixed-cell particle scans used `chunks_exact().enumerate().filter()`.

A fresh complete-run profile identified scattering, partitioning, and collision diagnostics as substantial costs.
The partition path included a separate iterator search helper.
The helper is absent from the final profile. These short sampled profiles identify work; their absolute times are not a controlled benchmark.

## Root cause and change

The filtered iterator searched for each next active particle before the loop processed it.
This build retained that search as additional iterator control work.
In simple terms, the loop used an extra search mechanism to skip inactive rows.

Each fixed scan now uses a direct row loop with an early `continue` for inactive particles.
The two conditions have the same meaning. The row order and arithmetic remain unchanged.
The new loop keeps all active-position validation and the original hash table.
It uses the existing assignment, key, slot, and output buffers.

This is a small change to the measured path. It does not require a new index cache or a different cell representation.
Those alternatives would add storage and lifetime rules without a demonstrated need.
Adaptive subdivision, collision random draws, contact handling, and bulk integration remain unchanged.

A separate experiment calculated the pair-angle sine and cosine before the three-component rotation loop.
Seven alternating before/after process pairs gave 51.47 and 51.53 ms for isolated scattering.
That experiment did not establish an improvement. It was removed.

## Correctness and adjacent checks

A new Rust test reuses the partition scratch space for empty, single-particle, and sparse active sets.
It checks cell counts, offsets, positive volume, stable member order, and reset metadata.
Inactive rows contain a nonfinite position, which must remain ignored.
Existing tests compare fixed and adaptive cells with TypeScript across grid sizes and allocation boundaries.
They also check nonfinite active positions, recovery after errors, and rejection of expired member views.

The complete native comparison ran three trials for each of nine cases and each of three implementations.
The implementations were TypeScript, copying Rust, and resident Rust.
All 81 runs matched reported results and final particle positions and velocities.
The tolerance is 1e-12 absolute plus 1e-10 relative, with a 1e-8 m/s absolute tolerance for particle velocities.
Discrete counts and categorical outputs matched exactly.
The comparison removes the backend label before checking physical results.

No result schema or saved-run migration changes. The backend version identifies the changed implementation.
This agreement checks numerical implementation. It does not establish new physical validation.

## Isolated timing and memory

The final isolated comparison uses seven alternating before/after process pairs per path.
Each process makes 100 warm-up calls and 2,000 timed calls.
Fixed cells, adaptive cells, and bulk steps use 4,096 particles. Scattering uses 256 particles.
Times include the JavaScript adapter call.

| Path | Before ms | After ms | Time reduction | WASM bytes, both |
| --- | ---: | ---: | ---: | ---: |
| Fixed partition | 96.52 | 70.68 | 26.8% | 2,228,224 |
| Adaptive partition | 158.63 | 154.40 | 2.7% | 2,228,224 |
| Bulk step | 79.38 | 79.19 | 0.2% | 2,228,224 |
| Scattering | 50.78 | 50.93 | -0.3% | 1,376,256 |

The first fixed-loop experiment also reduced isolated time, from 104.10 to 86.46 ms, or 16.9%.
The exact gain varies between batches. Both batches support retaining the fixed-loop change.
Adaptive, bulk, and scattering code did not change. Their timing differences do not establish gains from new algorithms.
Process RSS medians changed by less than 0.5 MiB in the final isolated comparison.
WASM memory size remained identical for each path.
The retained binary decreases from 145,932 to 145,739 bytes, including embedded source text.

## Browser comparison

The browser comparison uses nine fresh Chromium processes per implementation and case, with rotated order.
It compares TypeScript, resident v8, and resident v9 in 270 complete requests.
All physical results match within 1e-12 absolute plus 1e-10 relative tolerance. Discrete results match exactly.
No other tests or benchmarks from this task run during timing.
Runtime: Node v26.13.1, Chromium 159.0.8154.6, macOS arm64.

| Case | TS request ms | v8 request ms | v9 request ms | v8 simulation ms | v9 simulation ms | RSS change vs v8 MiB | RSS change vs TS MiB |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| collisionless2048 | 614.5 | 125.4 | 125.2 | 108.7 | 106.6 | -0.75 | -59.81 |
| contactClosed128 | 84.3 | 31.8 | 32.3 | 16.1 | 16.1 | +0.50 | -5.03 |
| contactOpen128 | 32.0 | 24.3 | 24.5 | 8.5 | 8.6 | +0.62 | +1.20 |
| default128 | 186.4 | 119.1 | 115.3 | 103.8 | 100.6 | +0.08 | -3.02 |
| fixed128 | 62.6 | 36.4 | 36.2 | 20.6 | 19.8 | -0.23 | +0.05 |
| fixed512 | 144.6 | 62.8 | 61.3 | 48.7 | 46.8 | -0.30 | -12.62 |
| fixed2048 | 519.7 | 170.8 | 162.5 | 156.8 | 148.0 | -0.17 | -62.78 |
| adaptive512 | 180.2 | 77.9 | 78.3 | 64.3 | 64.3 | +0.16 | -11.64 |
| closed512 | 141.3 | 63.1 | 61.9 | 49.5 | 47.7 | +0.27 | -11.52 |
| collisionless512 | 57.9 | 26.8 | 25.9 | 12.2 | 11.7 | -0.31 | -5.70 |

The large fixed-cell request uses 4.9% less time; its simulation uses 5.6% less time.
The default request uses 3.2% less time. The fixed-512 request uses 2.4% less time.
The short contact requests increase by 0.2–0.5 ms. Adaptive increases by 0.4 ms.
Those cases do not use the changed fixed-cell collision path. Do not attribute their timing changes to a new numerical method.
All final Rust request medians remain faster than TypeScript. The large fixed-cell case is about 3.2 times as fast.

WASM memory size is identical before and after in all ten cases.
The 128-, 512-, and 2,048-per-species cases use 1,376,256, 1,507,328, and 2,228,224 WASM bytes respectively.
Browser-family RSS changes against v8 range from -0.75 to +0.62 MiB. This does not establish a memory gain.
Against TypeScript, final Rust RSS medians range from about 62.8 MiB lower to 1.2 MiB higher.
RSS sums process resident memory sampled every 50 ms. Shared pages can be counted more than once.
These measurements apply to this machine and browser. They do not guarantee the same gain elsewhere.

## Evidence

Local raw evidence is under `output/rust-fixed-scan-20261128/`.
`baseline.json` records the baseline archive and commit. `provenance.json` records source and binary hashes.
The two CPU profiles and their summary files retain sampled call costs.
`angle-micro.json` retains the rejected angle experiment.
`partition-micro.json` and `micro-final.json` retain isolated samples.
`micro.ts` retains the isolated setup. The baseline archive contains the same setup.
`native-after/` retains full native results, particle states, source snapshots, timing, and process memory.
`baseline-browser-assets/` retains the old emitted worker and dependencies.
`browser-interleaved/` retains all browser trials, result comparisons, runtime details, and worker hashes.

## Final checks

Exact commands, exit codes, and log names are recorded in `output/rust-fixed-scan-20261128/checks.json`.

- `npm test`: 1,857 tests passed.
- `npm run lint`: passed.
- `npm run typecheck`: passed, including worker contracts.
- `npm run typecheck:tests`: passed.
- `npm run typecheck:infrastructure`: passed.
- `npm run typecheck:boundaries`: passed.
- `node --import tsx --test tests/native/*.test.ts tests/rust-particle-build.test.ts`: 31 tests passed.
- `PATH="$HOME/.cargo/bin:$PATH" cargo +1.100.1 test --manifest-path scientific/rust-particles/Cargo.toml`: 13 tests passed.
- `PLAYWRIGHT_BASE_URL=http://127.0.0.1:4173 npx playwright test e2e/rust-particles.spec.ts`: 14 tests passed on desktop and phone.
- `PATH="$HOME/.cargo/bin:$PATH" cargo +1.100.1 fmt --manifest-path scientific/rust-particles/Cargo.toml -- --check`: passed.
- `npm run build`: passed. The existing large-chunk warning remains.
- `git diff --check`: passed.

## Changed-path review

Both fixed-cell scans still visit rows in ascending order and skip exactly the same inactive rows.
Active finite-position checks remain before cell assignment.
Cell keys, hash probing, volume calculation, offsets, and member order retain their previous arithmetic.
The new test checks that reused scratch does not expose stale members.
The retained browser binary embeds the current Rust source and passes source-integrity admission.
No new allocation, external write, credential handling, or persisted-data format is introduced.
No correctness or compatibility gap was found in this changed path.

Retain the fixed-loop change. Keep the TypeScript reference for comparisons and unsupported modes.
Scattering remains a substantial cost. The rejected angle experiment does not justify a change to that path.
