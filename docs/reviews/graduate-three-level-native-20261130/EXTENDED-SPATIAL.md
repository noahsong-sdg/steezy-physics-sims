# Multilevel 1024/2048-cell study protocol

Declared on 30 November 2026 before the domain extension or new acceptance runs.

## Question

Five cases fail the complete 256/512-cell spatial assessment.
Test whether further refinement meets the existing population and escaped-power limits.
Keep the synthetic atom, physical mesh formula, rates, boundary conditions, and nonlinear solve criteria unchanged.
This study does not qualify real lithium radiation or device performance.

## Method and prerequisites

Use the block-preconditioned solver as the memory-saving candidate.
The [paired benchmark](PRECONDITIONED-BENCHMARK.md) verifies lower memory use at 128 and 512 cells, with longer elapsed times.
Larger-grid performance remains unknown.
Keep the default solver unchanged.

Extend the declared native domain to include 1024 and 2048 cells.
Extend conservative state splitting only as required for the 512-to-1024 and 1024-to-2048 transitions.
Check physical-width nesting, each level inventory, vector dimensions, and rejection outside the declared domain.
Test an actual low-depth solve at each new size.

Archive a separate executable and all thirteen solver source files.
Require a complete replay of all 244 retained inputs before the acceptance campaign.
Compare with the retained balanced reference outputs.
Require maximum absolute population difference <=1e-6 and relative escaped-power difference <=1e-5.
Require all existing residual, normalization, population-boundary, and energy checks.
Do not replace a failed replay with a smaller passing set.

Verify the complete finer-study manifest and all five selected case identities.
Require the completed 56-call benchmark and its independent verification.
Record source, helper, executable, prerequisite, and raw-manifest identities.

## Refinement paths

Use every failed case from `finer-spatial-summary.json`:

| Depth | Inverse temperature | Collision scale |
| --- | --- | --- |
| 1000 | 1 | 0.001 |
| 100000 | 1 | 0.001 |
| 1000 | 1 | 0.1 |
| 1000 | 5 | 0.001 |
| 100000 | 5 | 0.001 |

Start each path from its retained balanced 512-cell state at quadrature 64/128.
Split each parent into two children with identical log-gap coordinates.
Require physical-width nesting and each level inventory within 1e-12 before solving.
Solve 1024 cells, then split that balanced state and solve 2048 cells.
Stop a path after failed balance and retain its inputs and outputs.
Do not use a failed balance result to initialize another solve.

Record 512/1024 changes separately.
Assess 1024/2048 results with every original spatial criterion:

- Each volume-mean population absolute change <=1e-4.
- Each volume-weighted local L1 population change <=1e-4.
- Relative escaped-power change <=1e-3.

Do not round the narrow previous failure into a pass.
Do not infer an asymptotic error bound from two meshes.

## Final-grid quadrature and evidence

From each balanced 2048-cell result, solve quadrature 128/128 and 64/256 separately.
Require maximum cell-population change <=1e-6 and relative escaped-power change <=1e-5.
Require the existing balance checks for every solve.
A case passes only if its spatial and both quadrature assessments pass.
The complete study requires twenty new calls if all five paths reach their final grids.

Run scientific calls sequentially.
Record elapsed time and peak process RSS for every call.
Keep exact inputs, outputs, failures, and a complete raw manifest in a fresh directory.
Check source and executable identities before and after the campaign.
Do not rebuild an executable used by a live process.
Retain a nonzero final status when any case remains unresolved.
Use an independent verifier to recompute inventories, comparisons, counts, and decisions from retained artifacts.

## Claim limits

Earlier passing cases retain their original bounded evidence and mesh ranges.
Report these ranges separately when summarizing the sixteen original cases.
An unresolved result requires another declared method or refinement study.
It does not authorize relaxed criteria or an unrecorded larger mesh.
Physical validation and quantitative app radiation-loss admission remain closed.

## Current state

The native command and population-vector domains now include 1024 and 2048 cells.
The conservative split helper accepts coarse states through 1024 cells.
The equations, physical mesh, nonlinear limits, and default method remain unchanged.

Both extended integration tests pass in 23.885 seconds.
They check actual low-depth solves at both new sizes, physical balance, reflection, normalization, warm-state reuse, and invalid commands.
Both conservative split tests pass, including inventories, nesting, noninversion, and rejection beyond the declared domain.
All 112 preconditioned Rust unit tests and all 23 default Rust unit tests pass.
The first unit-test compile command omitted the analytic comparison module and failed.
The corrected command includes `--cfg analytic_jacobian` with the two preconditioned flags; all tests then pass.
This changes the test build command, not the solver.

Both repository typechecks, build, site check, and working diff check pass.
The existing bundle-size warning remains.

## Extended executable qualification and campaign start

The [extended replay](extended-replay-summary.json) is complete: all 244 retained-input comparisons pass.
The independent verifier checks 733 raw hashes, thirteen source identities, helper identities, four baselines, and all exact inputs.
It recomputes every available population and escaped-power comparison.
Maximum population difference is 1.8741119767184955e-12.
Maximum relative escaped-power difference is 3.623323863166661e-12.
All residual, normalization, population-boundary, and energy checks pass.
The original replay manifest remains unchanged; extra helper and console copies have a separate archive manifest.

The spatial runner passes replay, paired-benchmark, source, and retained-baseline checks before creating its fresh raw directory.
The [campaign start record](extended-spatial-start.json) identifies the executable, thirteen sources, six helpers, and three prerequisite summaries.
The native process is verified live on the first 1024-cell solve.
Do not change these sources or helpers, or rebuild the executable, while the campaign runs.
No spatial acceptance decision follows from successful qualification or a partial call log.
Keep all five unresolved cases open until complete result verification.
The candidate build retains the existing unused dense-function and diagnostic-field warnings.

The separate 244-input replay has started.
The [start record](extended-start.json) identifies its executable and thirteen archived source files.
Keep these scientific sources and the executable fixed until the replay is terminal.
Partial replay output does not establish compatibility.
No 1024/2048-cell spatial acceptance result exists.

## Acceptance runner preparation

`check_three_level_extended_spatial.py` implements the five declared refinement paths and twenty planned calls.
It requires all 244 replay comparisons and runs the separate replay verifier before creating a raw directory.
It also runs the paired-benchmark verifier and checks the retained finer-study manifest.
It requires the exact five failed case identities and the currently qualified solver source identities.
It records conservative initialization, both mesh comparisons, final-grid quadrature, time, peak RSS, and a raw manifest.
It retains failed balance results and returns a nonzero final status for unresolved cases.

Python compilation and both admission tests pass.
The runner test supplies three incomplete or stale persisted replay counters.
Each case rejects the campaign before creating results or accessing an executable.
This preparation does not establish a successful acceptance run.

`verify_three_level_extended_spatial.py` recomputes all five paths from retained inputs and outputs.
It checks exact conservative input bytes, process RSS records, source identities, baseline identities, and the complete raw artifact set.
It recomputes spatial and quadrature differences and compares every recorded decision.
Its negative test rejects two false physical or app admission claims before artifact access.
Full positive verification remains required after the acceptance campaign finishes.
Both repository typechecks, build, site check, and diff checks pass for this preparation.
The existing bundle-size warning remains.
