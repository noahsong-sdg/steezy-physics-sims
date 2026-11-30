# Preconditioned full-solver benchmark protocol

Declared before measurements on 30 November 2026.

Compare the qualified larger-grid compact analytic executable with the block-preconditioned candidate. Require all 244 candidate replay calls to pass before measurement. Require the original larger-grid 208-input qualification and all 36 balanced finer calls. Their executable identities must identify the same reference binary.

Use depths 1000 and 100000, inverse temperature 1, collision scale 0.001, and 128 and 512 cells. Use the exact retained fine and finer inputs at 64 angular nodes and 128 frequency nodes. Run seven alternating method pairs per case, for 56 measured calls. Launch each solve in a separate process.

Require the existing balance checks, population difference at most 1e-6, and relative power difference at most 1e-5 for every measured call. Keep failures. Record monotonic wall time, peak RSS, inputs, outputs, timing records, helpers, qualification identities, executable identities, and a raw manifest. Verify source-independent retained input bytes.

Report median time and peak RSS for each case and method. Do not require a speed gain. Do not select an unqualified result because its memory use is lower. Background machine load remains uncontrolled. Do not infer a universal speed ratio, spatial convergence, or physical validation.

## Preparation checks

Python compilation passes. A separate temporary harness changes only the qualification input path to the real failed 218/244 replay. The benchmark rejects it before creating a raw directory. This checks rejection of incomplete qualification; it does not establish a successful benchmark run. The complete preconditioned replay remains a prerequisite.

Type checks, build, and site checks pass. The existing large-chunk warning remains. Diff checks pass. No complete measured benchmark result exists yet.

## Active measurement and independent verification

The candidate passes all 244 retained-input comparisons before benchmark launch.
The paired benchmark now runs with both qualified executables.
Its result remains pending until all 56 calls finish and receive verification.
Do not infer complete performance from early calls.

The separate `verify_three_level_paired.py` checks raw identities, exact retained inputs, alternating method order, output diagnostics, comparison errors, and medians.
It also checks executable, helper, prerequisite, and baseline identities.
Elapsed time comes from the runner's monotonic clock; it cannot be reconstructed from the exported solver output.
Peak RSS must match the raw process timing record.
The verifier does not convert numerical agreement into physical validation.

Python compilation passes.
Three negative checks reject a stale persisted count, an incorrect passing counter, and a false physical-validation claim before artifact access.
A complete positive verification requires the finished benchmark.
Repository checks can overlap this uncontrolled local measurement; retain that limitation when reporting timing.
