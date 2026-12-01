# Lint and Rust random-stream review — 28 November 2026

## Result

All source lint errors are corrected. The resident backend now calculates Philox4x32-10 blocks in Rust. The returned random sequence is unchanged.

## Lint fixes

Saved course records entered the application through the unchecked result of `JSON.parse`. The code accessed fields before it established their types. In simple terms, saved data was trusted too early. The parser now accepts `unknown` and checks records and selected fields before copying them. This preserves valid and old-edition behavior. It avoids a cast that would hide malformed saved data. Regression tests cover stale editions, malformed fields, primitive records, invalid answers, and note-length limits.

Playback, render export, and the coupled target solver had redundant non-null assertions. Their indices and accepted-step conditions already establish the required values. The assertions now follow the actual compiler narrowing. Required assertions for `Array.at` remain. Existing playback, export, and thermal tests check behavior. No lint rules were disabled for these fixes.

The browser CI contract test still expected the checkout list from before Rust integration. The workflow already included the particle crate. The test now checks the current list and the retained binary and Rust source paths. Other scientific results remain outside that checkout.

## Execution path and Rust fix

The sampled resident run still spent CPU time in TypeScript Philox block generation. JavaScript used several operations to calculate each exact high product word. Rust uses native integer products for the same ten rounds.

Two 256-value buffers now supply separate initialization and collision streams. Each unsigned word is divided by 2³². Each value is exactly representable in binary floating point. The sampler and collision scheduler consume values in their original order. Legacy omitted selectors retain their historical TypeScript generator.

This choice removes the measured arithmetic work without moving the sampler, event solver, or diagnostic classification. It avoids one WASM call per draw. The buffers require 4,208 bytes including stream state. They exist before particle views. After particle allocation, the adapter refreshes its random-buffer views. Refills do not allocate or grow WASM memory. Disposal frees both stream buffers and prevents further draws.

The Rust function returns the available final partial buffer before exhaustion. It rejects invalid stream state before mutation. The source and binary identity include the new module. The retained artifact was rebuilt with Rust 1.100.1. Its size is 99,258 bytes.

## Measurement method

The previous backend is commit `5654d58`, resident v3. The new backend is resident v4. The native test used three fresh processes per case and backend. It ran the before and after batches without competing verification jobs.

The first separate browser batches had mixed timings. The TypeScript controls also changed between batches. Those results did not isolate the change and are not used to select the browser default.

The accepted browser check interleaved TypeScript, resident v3, and resident v4. Order rotated across three trials per case. Each trial used a fresh Chromium process family. The previous worker was rebuilt from the archived commit. Both workers were served together. The run had no competing verification jobs.

Round-trip time includes worker startup, module loading, integrity checks, simulation, and result transfer. RSS is the sampled sum of the browser process family. It can count shared pages more than once. Small differences are not evidence of a memory improvement.

| Case | Prior Rust ms | New Rust ms | Incremental speedup | New Rust vs TypeScript | Prior RSS MiB | New RSS MiB |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| fixed128 | 40.6 | 37.9 | 1.071× | 1.45× | 293.1 | 293.4 |
| fixed512 | 83.0 | 79.4 | 1.045× | 1.68× | 297.0 | 300.9 |
| fixed2048 | 235.3 | 219.5 | 1.072× | 2.28× | 306.9 | 306.6 |
| adaptive512 | 96.2 | 91.8 | 1.048× | 1.86× | 297.7 | 297.5 |
| closed512 | 81.8 | 76.2 | 1.073× | 1.77× | 293.8 | 294.5 |
| collisionless512 | 38.2 | 37.9 | 1.008× | 1.47× | 295.8 | 295.9 |

The five collision cases improve by about 4–7% in this browser check. The collisionless case is effectively unchanged. Browser RSS changes by at most about 1.4%. No memory reduction is claimed. The total browser speedup against TypeScript ranges from 1.45× to 2.28× in these cases.

| Case | Prior native ms | New native ms | Incremental speedup | Prior RSS MiB | New RSS MiB |
| --- | ---: | ---: | ---: | ---: | ---: |
| fixed128 | 26.67 | 25.02 | 1.066× | 81.4 | 81.9 |
| fixed512 | 66.62 | 60.42 | 1.103× | 82.4 | 82.2 |
| fixed2048 | 226.05 | 198.65 | 1.138× | 95.2 | 94.2 |
| adaptive512 | 82.09 | 77.22 | 1.063× | 83.7 | 82.3 |
| closed512 | 67.27 | 60.60 | 1.110× | 80.9 | 81.6 |
| collisionless512 | 26.00 | 25.44 | 1.022× | 82.0 | 81.8 |

All complete results and native final states pass the existing numerical comparison limits. The limits are relative 1e-10, absolute 1e-12, and particle-velocity absolute 1e-8 m/s. Separate stream tests require exact equality. They cover independent stream keys, 12,000 draws, partial buffers, allocation growth, every counter carry, final exhaustion, invalid state, and disposal. Native before/after saved data are also exactly equal in all 18 trial comparisons: True.

Accepted evidence is under `output/rust-next-20261128/`. Browser evidence is `browser-interleaved/benchmark.json`; native evidence is `native-before/benchmark.json` and `native-after/benchmark.json`. Raw replies, input/source hashes, baseline build inputs, and the CPU profile are retained there. Browser version: 159.0.8154.6. Node: 26.13.1. Platform: macOS arm64. Three trials do not establish performance on all devices.

## Verification

- `npm run lint`: passed, zero errors and warnings.
- `npm run typecheck`: passed, including the worker contract check.
- `npm run typecheck:tests`: passed.
- `npm run typecheck:infrastructure`: passed.
- `npm run typecheck:boundaries`: passed.
- Focused script and native stream test typechecks: passed.
- `npm run build`: passed; the existing large-chunk warning remains.
- `npm run build:particles`: passed.
- `node --import tsx --test tests/native/*.test.ts tests/rust-particle-build.test.ts`: 16 tests passed.
- `cargo +1.100.1 test --locked --manifest-path scientific/rust-particles/Cargo.toml`: nine tests passed.
- `cargo +1.100.1 fmt --manifest-path scientific/rust-particles/Cargo.toml -- --check`: passed.
- Browser particle checks: four desktop and four phone tests passed.
- `npm test`: 1,857 tests passed. The final result is in `tests-final.log`.

## Scope

The local-regime diagnostic scans remain a measured TypeScript cost. Contact-time search remains in its checked TypeScript implementation. This change does not port every numerical path, establish full optimization, or add physical validation. No deployment was performed. Unrelated Antares work remains separate.
