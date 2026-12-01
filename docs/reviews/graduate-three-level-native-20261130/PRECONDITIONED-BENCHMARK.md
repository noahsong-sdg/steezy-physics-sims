# Preconditioned full-solver benchmark protocol

Declared before measurements on 30 November 2026.

Compare the qualified larger-grid compact analytic executable with the block-preconditioned candidate. Require all 244 candidate replay calls to pass before measurement. Require the original larger-grid 208-input qualification and all 36 balanced finer calls. Their executable identities must identify the same reference binary.

Use depths 1000 and 100000, inverse temperature 1, collision scale 0.001, and 128 and 512 cells. Use the exact retained fine and finer inputs at 64 angular nodes and 128 frequency nodes. Run seven alternating method pairs per case, for 56 measured calls. Launch each solve in a separate process.

Require the existing balance checks, population difference at most 1e-6, and relative power difference at most 1e-5 for every measured call. Keep failures. Record monotonic wall time, peak RSS, inputs, outputs, timing records, helpers, qualification identities, executable identities, and a raw manifest. Verify source-independent retained input bytes.

Report median time and peak RSS for each case and method. Do not require a speed gain. Do not select an unqualified result because its memory use is lower. Background machine load remains uncontrolled. Do not infer a universal speed ratio, spatial convergence, or physical validation.

## Preparation checks

Python compilation passes. A separate temporary harness changes only the qualification input path to the real failed 218/244 replay. The benchmark rejects it before creating a raw directory. This checks rejection of incomplete qualification; it does not establish a successful benchmark run. The complete preconditioned replay remains a prerequisite.

Type checks, build, and site checks pass. The existing large-chunk warning remains. Diff checks pass. At preparation, no complete measured result existed.

## Measurement and independent verification

The candidate passes all 244 retained-input comparisons before benchmark launch.
The paired benchmark ran with both qualified executables.
All 56 calls now pass independent verification; the completed result follows below.
Do not infer complete performance from early calls.

The separate `verify_three_level_paired.py` checks raw identities, exact retained inputs, alternating method order, output diagnostics, comparison errors, and medians.
It also checks executable, helper, prerequisite, and baseline identities.
Elapsed time comes from the runner's monotonic clock; it cannot be reconstructed from the exported solver output.
Peak RSS must match the raw process timing record.
The verifier does not convert numerical agreement into physical validation.

Python compilation passes.
Three negative checks reject a stale persisted count, an incorrect passing counter, and a false physical-validation claim before artifact access.
A complete positive verification now passes against the finished benchmark.
Repository checks can overlap this uncontrolled local measurement; retain that limitation when reporting timing.

## Completed paired result

The [summary](preconditioned-paired-summary.json) records all 56 calls and four case medians.
Each case has seven alternating method pairs.
All balance and retained-reference comparisons pass.

| Depth | Cells | Compact median time, s | Preconditioned median time, s | Compact median peak RSS, MiB | Preconditioned median peak RSS, MiB |
| --- | --- | --- | --- | --- | --- |
| 1000 | 128 | 3.228 | 9.418 | 3.22 | 2.16 |
| 100000 | 128 | 3.317 | 10.618 | 3.22 | 2.16 |
| 1000 | 512 | 36.611 | 60.438 | 22.28 | 2.83 |
| 100000 | 512 | 50.032 | 66.824 | 22.30 | 2.80 |

The preconditioned method reduces median peak RSS by about 33% at 128 cells and 87% at 512 cells.
It is slower in every measured case.
Its median time is about 2.92–3.20 times the compact time at 128 cells and 1.34–1.65 times at 512 cells.
These are local measurements with uncontrolled background load, including repository checks.
They do not establish timing or memory at larger meshes.

Maximum population difference is 5.415112802609201e-13.
Maximum relative escaped-power difference is 2.4291679778798425e-13.
Both remain below the unchanged limits.
The independent verifier checks 169 raw identities, 56 exact input files, method order, process RSS records, output diagnostics, comparisons, and medians.
It also verifies executable, helper, prerequisite, and baseline identities.
Extra helper, verifier, and console copies are archived separately; the original raw manifest remains unchanged.

## Method decision

Retain the compact method for the measured cases when elapsed time has priority.
Use the qualified preconditioned method as the memory-saving candidate for further mesh refinement.
Declare each larger-grid study before running it and retain comparison checks.
Do not assume a speed advantage or extrapolate measured RSS as a guaranteed larger-grid value.
Keep the default solver unchanged.
The five unresolved spatial cases and physical applicability remain open.
App admission remains closed.
