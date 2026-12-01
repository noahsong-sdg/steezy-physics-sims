# Rust structural kernel review

## Problem and cause

The structural model repeated small NumPy operations inside Python quadrature loops. A baseline profile recorded 4,992 material updates. These updates used 0.193 seconds of 0.262 seconds in the measured run.

Python managed many small operations. This overhead dominated the calculation. The sparse solve was not the main cause.

## Change

Rust now computes the material response and element assembly in one batch per Newton iteration. SciPy still solves the sparse equilibrium system. The independent Python path remains available.

This boundary removes the measured overhead without replacing the established sparse solver. Reusable buffers prevent repeated packing allocations. Source checks reject stale native binaries. Failed solves preserve accepted states.

## Evidence

Final-source evidence: `output/rust-engineering-benchmark-v4/benchmark.json`. Each case used three fresh processes per implementation. Timings exclude imports and include mesh construction and two solves.

| Mesh cells | Python seconds | Rust seconds | Speed ratio | Python peak MB | Rust peak MB |
| --- | ---: | ---: | ---: | ---: | ---: |
| 12 × 8 | 0.150 | 0.0120 | 12.51 | 68.7 | 69.1 |
| 32 × 24 | 1.368 | 0.0867 | 15.79 | 96.9 | 91.8 |
| 64 × 48 | 5.624 | 0.5231 | 10.75 | 173.0 | 174.4 |

MB means 1,000,000 bytes. Peak memory includes Python and its numerical libraries. Rust does not establish a peak-memory reduction in these cases.

The first comparison failed because the implementations stopped at different Newton iterations. Both met the original force tolerance. The repeated comparison used a tighter force tolerance of 1e-11 for both implementations. Field comparison limits did not change. The default force tolerance remains 1e-8.

The second benchmark passed, but Rust used 214 MB on the largest mesh. Buffer reuse reduced this to 177 MB in the third benchmark. Retain all three runs, including the failed run.

Every final-run case passed full displacement, stress, and plastic-strain comparisons. The test suite also compares loading states and energy terms. These checks establish numerical agreement for the tested cases. They do not establish device accuracy.

Each benchmark retains exact source snapshots. The fourth run checks the final formatted kernel and failure-report code.

## Remaining limits

The kernel uses small-strain, isotropic plasticity. Existing material, activation, transport, and physical convergence limits remain open. No new physics results enter the app through this change.

The native adapter supports macOS and Linux library names. Windows support remains unverified. Rust does not replace Blender, the browser interface, or external scientific solvers.

## Verification results

- `cargo +1.100.1 test --locked --manifest-path scientific/rust-engineering/Cargo.toml`: 3 tests passed.
- `cargo +1.100.1 build --release --locked --manifest-path scientific/rust-engineering/Cargo.toml`: passed.
- `cargo +1.100.1 fmt --check --manifest-path scientific/rust-engineering/Cargo.toml`: passed.
- `OMP_NUM_THREADS=1 python -m unittest discover -s scientific/reactor-engineering -p 'test_*.py'`: 63 tests passed.
- `npm run typecheck`: passed.
- `npm run build`: passed, with existing large-chunk notices.
- `git diff --cached --check`: passed.

The engineering tests emitted OpenMC duplicate-ID and deprecation warnings. They did not fail. The new Linux workflow has not run remotely.
