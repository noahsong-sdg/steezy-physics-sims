# Rust thermal kernel review

## Problem and cause

The thermal model built its conductance matrix with Python loops and repeated list appends. A 64 × 48 profile measured 0.022 seconds in matrix assembly, from 0.077 seconds total. Sparse factorization and solves used approximately 0.044 seconds in compiled SuperLU code.

Python overhead affected assembly. The sparse solver already used compiled code. A replacement linear solver would add numerical risk without addressing the main Python cost.

## Change

Rust now computes finite-volume conductance, cell capacities, time-step right-hand sides, energy terms, and temperature-limit checks. SciPy retains sparse factorization and solves. Python retains input checks, coolant correlations, time scheduling, and output records.

The Rust matrix uses one diagonal entry per cell. It stores each off-diagonal connection once. This removes Python lists and duplicate diagonal entries. The thermal adapter reuses vector buffers and buffer pointers. It releases the initial matrix reference after transfer to the time loop.

The first benchmark found slower tiny cases and little change in recorded cases. Repeated pointer conversion and duplicate temperature checks added overhead. The final version binds pointers once and performs native temperature checks once. Retain the earlier runs for comparison.

Both implementations now reject negative or nonfinite contact resistance. The earlier Python model had no direct check for this input. Negative contact resistance can produce nonphysical heat transfer. A shared domain check prevents this error before assembly. Regression tests cover both implementations.

## Correctness

The Python reference remains available with `backend='python-reference'`. It retains the original matrix and time-step equations. The default backend is Rust. No automatic fallback hides a missing or stale native library.

Tests compare complete solid and coolant temperature fields, retained times, energy terms, and temperature-limit decisions. Cases include both backings, partial beam interception, Gaussian profiles, laminar flow, cooling loss, nonuniform depth cells, and contact resistance. Independent checks cover insulated energy conservation and backward-Euler arithmetic.

The benchmark compares every retained field in each trial. Temperature limits are 1e-11 relative and 1e-8 K absolute. Energy limits are 1e-10 relative and 1e-7 J absolute. These limits were set before the first benchmark. They did not change between benchmark versions.

## Evidence and limits

The final benchmark is `output/rust-thermal-benchmark-v4/benchmark.json`. It retains exact source snapshots, input hashes, worker logs, and complete field arrays. Each case uses three fresh processes per implementation. Processes run serially with one OpenMP and OpenBLAS thread.

Timings exclude imports, input loading, and output compression. Peak resident memory includes the interpreter, loaded inputs, and numerical libraries. Small timing differences and small memory differences can reflect process variation.

No physical equations, time-step schedule, or app physics records changed. Numerical agreement does not establish device accuracy. Existing transport, activation, material, and convergence limits remain open. The new Linux workflow has not run remotely.

## Measured results

| Case | Python ms | Rust ms | Speed ratio | Python peak MB | Rust peak MB |
| --- | ---: | ---: | ---: | ---: | ---: |
| copper-8-8 | 3.37 | 5.20 | 0.65 | 69.0 | 69.3 |
| copper-64-48 | 76.36 | 56.86 | 1.34 | 97.3 | 93.0 |
| copper-128-96 | 281.03 | 227.48 | 1.24 | 141.1 | 136.1 |
| stainless316-8-8 | 3.27 | 4.40 | 0.74 | 67.3 | 67.4 |
| stainless316-64-48 | 71.63 | 49.85 | 1.44 | 88.1 | 88.7 |
| stainless316-128-96 | 311.24 | 257.32 | 1.21 | 149.7 | 138.1 |
| copper-imposed-recorded | 308.54 | 293.59 | 1.05 | 98.7 | 96.1 |
| copper-delivered-recorded | 358.65 | 360.56 | 0.99 | 102.5 | 107.8 |
| stainless316-imposed-recorded | 357.34 | 367.75 | 0.97 | 104.8 | 104.0 |
| stainless316-delivered-recorded | 336.37 | 294.87 | 1.14 | 99.6 | 100.6 |

MB means 1,000,000 bytes. A speed ratio above one means Rust was faster. Tiny cases were slower by approximately 1–2 ms. Recorded cases showed no uniform speed or memory benefit. Larger synthetic cases showed clearer speed gains.

## Refinement checks

Evidence: `output/rust-thermal-convergence-v1/results.json`. The retained `check.py` verifies source hashes against the benchmark before execution. It compares three spatial levels and three time-step levels for all four recorded cases.

Both implementations produced identical refinement error values and gate decisions. The imposed-source cases passed their existing temperature gates. Both beamline-derived cases failed. Copper retained 0.967 K spatial and 0.272 K time errors. Stainless steel retained 0.0344 K spatial and 0.364 K time errors. The gate remains 0.05 K. These are saved campaign inputs, not new device validation.

## Checks run

- `cargo +1.100.1 test --locked --manifest-path scientific/rust-engineering/Cargo.toml`: 6 tests passed.
- `cargo +1.100.1 build --release --locked --manifest-path scientific/rust-engineering/Cargo.toml`: passed.
- `cargo +1.100.1 fmt --check --manifest-path scientific/rust-engineering/Cargo.toml`: passed.
- `OMP_NUM_THREADS=1 python -m unittest discover -s scientific/reactor-engineering -p 'test_*.py'`: 67 tests passed.
- `python -m unittest discover -s tests -p 'test_project_evidence.py'`: 2 tests passed, including stale archive data.
- `OMP_NUM_THREADS=1 python scripts/benchmark-rust-thermal.py output/rust-thermal-benchmark-v4 --recorded output/target-foundation-v2`: all ten cases passed, with three trials per implementation.
- `OMP_NUM_THREADS=1 OPENBLAS_NUM_THREADS=1 python output/rust-thermal-convergence-v1/check.py`: all four comparisons passed.
- `npm run typecheck`: passed.
- `npm run build`: passed, with existing large-chunk notices.

The full engineering suite emitted OpenMC duplicate-ID and deprecation warnings. These warnings did not fail the tests.

The two imposed-source command-line runs also passed:

```sh
python scientific/reactor-engineering/run.py output/target-foundation-v2/copper-imposed-source.json scientific/reactor-engineering/copper.json output/rust-thermal-integration-v1/copper
python scientific/reactor-engineering/run.py output/target-foundation-v2/stainless316-imposed-source.json scientific/reactor-engineering/stainless316.json output/rust-thermal-integration-v1/stainless316
```

Both summaries record `rust-thermal-FV-v1` and native source and binary hashes. Final energy residuals were 8.90e-8 J for copper and 1.56e-8 J for stainless steel. `git diff --cached --check` also passed.
