# Target depth, source sampling, and coolant refinement

**Date:** 29 November 2026, Pacific time.
**Result:** Separate temperature checks pass for both backings after a finer coolant follow-up.
**Qualification:** Conditional numerical evidence. Physical acceptance and app integration remain open.

## Problem and correction

The exporter forced 32 backing cells and 160 output intervals for every fresh calculation.
Those fixed values prevented independent source-resolution studies through the export path.
An optional fourth JSON path now supplies only film cells, backing cells, and output intervals.
Existing calls retain their defaults. Completed runs retain their original mesh and cannot accept a resolution change.
This explicit option permits the required studies without changing live app behavior or silently reinterpreting old results.

The 4/8/16 coolant sequence failed for both backings.
The temperature differences decreased but remained above the unchanged 0.05 K criterion.
The declared follow-up added one 32-cell coolant case per backing.
It reused the retained 8- and 16-cell fields only after verifying their hashes.
The complete original failed campaign remains unchanged.

## Numerical results

Each error is the maximum difference between peak-temperature histories at common retained times.
No interpolation enters the comparison. The audit recomputes these errors from retained thermal fields.

| Backing | Dimension | Levels | First difference, K | Final difference, K | Result |
| --- | --- | --- | ---: | ---: | --- |
| copper | film | 8/16/32 | 7.12100245e-09 | 9.96476501e-09 | pass |
| copper | backing | 16/32/64 | 0.00175941118 | 0.000446070064 | pass |
| copper | samples | 80/160/320 | 8.35598257e-12 | 4.54747351e-12 | pass |
| copper | coolant | 4/8/16 | 0.146610209 | 0.0738376655 | fail; retained |
| stainless316 | film | 8/16/32 | 7.49707851e-09 | 3.27245289e-08 | pass |
| stainless316 | backing | 16/32/64 | 0.0423816267 | 0.0106674488 | pass |
| stainless316 | samples | 80/160/320 | 2.58637556e-11 | 1.54614099e-11 | pass |
| stainless316 | coolant | 4/8/16 | 0.146475299 | 0.0738063376 | fail; retained |
| copper | coolant follow-up | 8/16/32 | 0.0738376655 | 0.0370515546 | pass |
| stainless316 | coolant follow-up | 8/16/32 | 0.0738063376 | 0.037042669 | pass |

Film differences satisfy the declared 1e-7 K numerical-indifference allowance.
Their small nonmonotonic differences do not establish a convergence order.
The sample comparison retains only times present at every level; it does not test unsampled continuous-time extrema.
Film refinement changes deposition and conduction resolution together. It does not isolate deposition quadrature error.

All cases hold 256 radial cells and 0.000390625 s maximum thermal steps fixed.
Each dimension changes independently around the stated baseline.
These passes do not establish a combined error below 0.05 K or a jointly refined final operating margin.
A joint refinement and source-integrator tolerance study remain necessary.

## Evidence and reproduction

The complete study protocol is [S-02](../../requirements/studies/S-02-TARGET.md).

```sh
env OMP_NUM_THREADS=1 OPENBLAS_NUM_THREADS=1 \
 /Users/noahs/Developer/salamander-env/envs/moose/bin/python \
 scripts/run-target-resolution.py output/graduate-target-refinement-20261129 output/fresh-resolution

env OMP_NUM_THREADS=1 OPENBLAS_NUM_THREADS=1 \
 /Users/noahs/Developer/salamander-env/envs/moose/bin/python \
 scripts/extend-target-coolant.py output/fresh-resolution output/fresh-coolant
```

Use fresh output paths. Run the campaigns serially.
The first campaign produces 18 cases; the extension produces two new cases.
Both retain source copies, input hashes, full thermal fields, and energy audits.
The first campaign began from `b653636` with changes committed in `6485ee0`.
The extension source snapshot includes the peak-history memory correction committed in `b1757c9`.
Later tutorial changes do not alter the thermal equations or source calculations.

The [evidence audit](../../../output/graduate-target-coolant-20261129/evidence-audit.json) verifies source-snapshot, input, case, resolution, and thermal hashes.
It independently recomputes ten comparisons and checks all twenty energy audits.
The maximum independent energy-audit error is 1.42602403e-06 J.
Those audits independently reconstruct storage and left-held source integration.
They retain the solver outlet ledger rather than independently integrating coolant substeps.

Recorded campaign SHA-256 values:

```text
3c828a0396b6e86f355673abb71bd9fdade381a50df52b7385060020bc9e50f8  output/graduate-target-resolution-20261129/campaign.json
80e72b79b1aef6d4bdb38287146212476690419c2ed4b4856f012637876d7b68  output/graduate-target-coolant-20261129/campaign.json
2f106eed3adfc920d92fb1e8538a5f6c5590acb61df9a00ed92f5ef514acf140  output/graduate-target-coolant-20261129/evidence-audit.json
```

## Learning and software checks

- Engineering suite: 69 tests passed. The new analytic steady test covers both backings, contact resistance, and coolant warming.
- Export regression passed: defaults, independent resolution, retained history, invalid inputs, and stale depthless data.
- Final export, scope, tutorial, and equation checks: 28 tests passed.
- App and infrastructure typechecks, build, and site checks passed.
- Browser checks passed at 1440×1000 and 390×844. Both plots and derivations opened without page errors.

Exact software check commands:

```sh
env OMP_NUM_THREADS=1 OPENBLAS_NUM_THREADS=1 /Users/noahs/Developer/salamander-env/envs/moose/bin/python -m unittest discover -s scientific/reactor-engineering -p 'test_*.py'
node_modules/.bin/tsx --test tests/engineering-export.test.ts tests/model-scope.test.ts tests/numbered-tutorials.test.ts tests/equation-plots.test.ts tests/documentation-page.test.ts tests/guide-learning.test.ts
npm run typecheck
npm run typecheck:infrastructure
npm run build
npm run check:site
```

Tutorial 7 now includes the cell and combined energy derivations, interactive equation plots, prediction questions, and model limits.
The phone review found a clipped equation; a two-line form fixes it without changing the equation.
Screenshots and browser results remain in [the local browser record](../../../output/graduate-target-resolution-20261129/browser/results.json).

## Remaining requirements

S-02.04 now has additional separate temperature-resolution evidence.
Adaptive source tolerances, independent deposition quadrature, joint refinement, and structural resolution remain open.
Actual channel routing, material inputs, source feedback, activation coverage, and published benchmark discrepancies remain unresolved.
No material-survival, device-performance, or measured-accuracy claim follows.
Learner assessment and independent human review remain open.
