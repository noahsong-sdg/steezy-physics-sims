# Joint target refinement and deposition integration

**Date:** 29 November 2026, Pacific time.
**Result:** Both backings pass the declared joint temperature, retained-forcing, and fixed-composition deposition-integration checks.
**Scope:** Conditional numerical evidence. Physical acceptance and app integration remain open.

## Why this comparison was necessary

Separate resolution checks did not test the combined effect of changing several numerical settings.
The joint sequence changes radial, film, backing, and coolant cells together with the maximum thermal step.
Source-output sampling stays fixed at 320 intervals after its separate check.
The [protocol](../../requirements/studies/S-02-TARGET.md#joint-and-source-integrator-follow-up) fixes the sequence and limits before execution.

The three joint levels use 64/128/256 radial cells, 8/16/32 film cells, 16/32/64 backing cells, and 16/32/64 coolant cells.
Maximum thermal steps are 0.00078125/0.000390625/0.0001953125 s.
All cases use the same delivered beam, physical coefficients, and exposure history.

## Joint results

Errors are maximum differences between peak-temperature histories at identical retained times.
The field audit reconstructs each peak from its full retained temperature field.

| Backing | First difference, K | Final difference, K | Criterion, K | Finest retained peak, K | Result |
| --- | ---: | ---: | ---: | ---: | --- |
| copper | 0.0650041719 | 0.0262474797 | 0.05 | 398.220185529 | pass |
| stainless316 | 0.0531473205 | 0.0260175778 | 0.05 | 471.653337178 | pass |

Both final differences decrease and satisfy the unchanged criterion.
The peak value need not change monotonically when several numerical settings change together.
These differences do not establish a rigorous continuum error bound or bound unsampled temporal extrema.
The sequence does not independently isolate deposition integration from film conduction.

## Source-integrator comparisons

Seven source calculations per backing vary relative tolerance, absolute tolerance, and maximum source step separately.
Each dimension has two successive comparisons on the same final grid and retained time grid.
All twelve retained-forcing comparisons have zero power difference at the stored floating-point precision.
Their temperature-difference bounds are therefore zero, below the declared 0.005 K limit.

The audit checks that the requested controls actually changed in each exported source.
Zero retained heat difference does not establish zero error in every source output.
It also does not test a different operating regime or establish exact continuous-time forcing.
The source-error bound requires fixed thermal coefficients and identical thermal steps, source times, boundaries, and initial conditions.

## Energy and provenance audit

The [campaign](../../../output/graduate-target-joint-20261129/campaign.json) contains fourteen source cases and six joint cases.
All twenty exports and six energy-audit commands exit successfully.
The [evidence audit](../../../output/graduate-target-joint-20261129/evidence-audit.json) verifies source snapshots, foundation inputs, cases, resolutions, and thermal hashes.
It recomputes six source-comparison groups, two joint comparisons, and all six energy audits.
The largest energy-audit error is 1.76292269e-6 J.

The energy audit independently reconstructs retained storage and left-held deposited energy.
It uses the retained outlet-energy ledger; it does not independently integrate internal coolant substeps.
The source snapshot began at `339e353`.
The later bound-domain correction in `3427c98` adds admission checks without changing valid-case arithmetic.
The evidence audit recomputes all source bounds with that corrected function and retains its hash.

Campaign SHA-256:

```text
41213c3557cb02ac9f7d9adc3704ae53e3a42971490dab8db9795170cb08b2f8
```

Run the campaign in a fresh output directory:

```sh
env OMP_NUM_THREADS=1 OPENBLAS_NUM_THREADS=1 \
 /Users/noahs/Developer/salamander-env/envs/moose/bin/python \
 scripts/run-target-joint.py output/graduate-target-refinement-20261129 output/fresh-joint
```

## Remaining deposition and physical requirements

These inputs have `radiation: null`.
They test charged-beam and specified deposited-alpha heating, without neutron/photon return deposition.
They do not establish numerical convergence of a supplied nuclear transport field.
The independent fixed-grid deposition campaign is `output/graduate-target-deposition-20261129`.

The new offline reference integrates over projectile energy instead of using the production cell substeps.
It reuses physical stopping and reaction functions, while retaining the same interface absorption definition.
This isolates numerical integration without changing the physical model or app behavior.
Its [derivation](../../REACTOR-ENGINEERING.md#independent-deposition-integration-at-a-fixed-composition) includes analytic energy controls and a prediction question.
The reference preserves raw reaction populations and the admitted stopping-composition normalization separately.

The reference uses 32/64/128 quadrature intervals, with the finest joint material grid and retained compositions fixed.
Each bound applies to the difference between retained forcing histories under the stated fixed-coefficient thermal model.

| Backing | Final reference-refinement bound, K | Production-versus-reference bound, K | Result |
| --- | ---: | ---: | --- |
| copper | 8.95624525e-10 | 2.51316138e-7 | pass |
| stainless316 | 8.87528571e-10 | 2.51461537e-7 | pass |

The declared limits are 0.0005 K for reference refinement and 0.005 K for the production comparison.
Reference differences at these levels reflect floating-point precision; they do not establish an observed convergence order.
The [deposition evidence audit](../../../output/graduate-target-deposition-20261129/evidence-audit.json) verifies source, input, case, and output hashes.
It recomputes all comparison bounds and checks 1,968 retained-state energy balances.
The largest energy-balance discrepancy is 6.82121026e-13 W.
This ledger check complements the analytic tests; it does not independently validate the shared physical functions.

Run the deposition comparison only after the joint campaign completes:

```sh
env OMP_NUM_THREADS=1 OPENBLAS_NUM_THREADS=1 \
 /Users/noahs/Developer/salamander-env/envs/moose/bin/python \
 scripts/run-deposition-reference.py output/graduate-target-joint-20261129 output/fresh-deposition
```

The deposition campaign source is commit `db6b720`.
Its campaign SHA-256 is `b31383a237650991dee3fe631c7c4710aee098f79869ddf671bb1df185366e0e`.
Both campaigns keep `qualified: false` and `appIntegrationAllowed: false`.

Structural refinement, applicable properties and supports, feedback, activation, and experimental benchmark discrepancies remain open.
No material-survival, device-performance, or measured-accuracy claim follows from this campaign.
Actual learner assessment and independent human review remain open.

## Checks

The following checks pass:

- Nine deposition-reference and engineering-export tests, including stale inputs and the packing-roundoff boundary.
- Three source-error-bound tests.
- App and infrastructure typechecks, build, and site checks.
- The full engineering suite passed all 72 tests before these offline reference additions; the production thermal code did not change.

```sh
node_modules/.bin/tsx --test tests/deposition-reference.test.ts tests/engineering-export.test.ts
env OMP_NUM_THREADS=1 OPENBLAS_NUM_THREADS=1 /Users/noahs/Developer/salamander-env/envs/moose/bin/python -m unittest discover -s scientific/reactor-engineering -p test_source_error.py
npm run typecheck
npm run typecheck:infrastructure
npm run build
npm run check:site
git diff --check
```

No interface change occurred in this step. These checks do not constitute a fresh browser or learner assessment.
