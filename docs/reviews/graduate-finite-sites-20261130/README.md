# Finite substrate-site inventory review

## Decision and traced limitation

Keep this reference outside live app predictions.
The linear gas/surface model has unlimited storage and coverage-independent adsorption.
It cannot test whether filling substrate sites changes collection during a finite run.
In simple terms, occupied binding sites cannot accept a second atom in this model.
The [surface source review](../graduate-lithium-surface-data-20261129/README.md) motivates coverage-dependent model structure, without admitting separator coefficients.

This implements the [predeclared finite-site protocol](../../requirements/studies/S-01-FINITE-SITES.md).
It adds a separate uniform, isothermal reference with gas, bound surface, and collected inventories.
No existing radial, thermal, or browser execution path changes.
It uses a single finite capacity, rather than adding unsupported material-dependent mechanisms to an admitted model.
Capacity and transfer frequencies remain mathematical sensitivity inputs.

## Equations and numerical method

Adsorption is `a G (1-S/K)`, desorption is `d S`, and collection is `lambda G`.
Here G is gas inventory, S is surface inventory, and K is site capacity.
The model assumes equivalent independent sites and no condensed film.
The joint gas/surface/collection account equals initial inventory plus feed.

Backward Euler treats transfer and collection at the same endpoint.
The surface endpoint is a rational function of the gas endpoint.
For admitted initial coverage, the surface derivative with respect to endpoint gas is nonnegative:

    dS_new/dG_new = dt a (1+dt d-S_old/K)/(1+dt d+dt a G_new/K)^2 >= 0

The joint gas balance has derivative at least `1+dt lambda`, so its root is unique.
Its nonnegative bracket provides positive gas inventory and bounded surface coverage.
Bisection stops at a relative endpoint balance residual of 1e-15.
This is stricter than the protocol's maximum 1e-14 tolerance.
No post-step clipping or capacity correction is used.
Nonfinite inputs, invalid rates, above-capacity initial states, and unconverged roots fail.
The exact empty, unfed system retains zero gas and surface inventory.

The independent reference uses continuous Radau integration of all three inventories, with an analytic Jacobian.
It uses residence-time units, rather than the Rust time-stepping equations.
Two integration tolerances check reference resolution.
The audit checks sampled reference conservation and coverage without clipping.
The Rust endpoint checks enforce inventory and capacity at every accepted step.

## Numerical results

All 162 declared cases pass after tightening the endpoint solve.
Six Rust tests pass for limiting cases and invalid domains.

| Quantity | Maximum |
| --- | ---: |
| Joint balance residual / available inventory | 2.957e-13 |
| Independent reference tolerance difference / available inventory | 2.576e-14 |
| Finest independent difference / available inventory | 3.044e-5 |
| Last time-refinement difference / available inventory | 9.127e-5 |

All independent errors decrease under time refinement within the predeclared roundoff allowance.
The audit rejects stale schemas, duplicate cases, and missing cases.
The independent and refinement errors pass the unchanged 0.005 budget.
These checks establish numerical behavior for the declared equations, not physical surface accuracy.

## Preserved first failure and fix

The first campaign passed the inventory error budget but failed monotone error refinement.
With zero adsorption, the exact endpoint gas inventory is one and accumulated collection is five.
The original 1e-14 root tolerance produced a small repeated bias.
Its normalized error increased from approximately 1.25e-13 at 128 steps to 1.94e-12 at 2048 steps.
Thus refinement exposed accumulated nonlinear-solve error in an otherwise constant solution.

The fix tightens the root tolerance to 1e-15.
The numerical acceptance budgets and roundoff allowance remain unchanged.
This addresses the error source without adding special cases for each equilibrium or weakening the refinement test.
The first failed results, audit, and evidence record remain beside the passing campaign.

## Conditional capacity effect

Each case begins with one gas reference inventory and receives five more during the run.
The following finest cases use adsorption frequency times residence time equal to 100, with zero desorption.

| Site capacity | Final gas inventory | Stored inventory | Collected inventory |
| --- | ---: | ---: | ---: |
| 0.01 | 0.999932 | 0.010000 | 4.990068 |
| 1 | 0.993019 | 1.000000 | 4.006981 |
| 100 | 0.010517 | 5.928363 | 0.061120 |

Small capacity permits collection to recover after sites fill in this site-only reference.
It does not mean a real lithium-coated wall stops collecting atoms.
Multilayer deposition and condensed-film growth are excluded.
A physical model must distinguish finite substrate binding from continued deposition on lithium itself.
No isotope separation or actual production rate follows from these uniform-inventory results.

## Reproduction

```sh
/Users/noahs/.cargo/bin/rustc --edition=2021 --test scientific/continuous-extraction/finite_sites.rs -o /tmp/finite-sites-tests
/tmp/finite-sites-tests
/Users/noahs/.cargo/bin/rustc --edition=2021 -O scientific/continuous-extraction/finite_sites.rs -o /tmp/finite-sites
/tmp/finite-sites > output/graduate-finite-sites-20261130/results.csv
OPENBLAS_NUM_THREADS=1 /Users/noahs/Developer/salamander-env/envs/moose/bin/python scientific/continuous-extraction/audit_finite_sites.py
```

The retained output includes source/input hashes, all campaign rows, tests, independent checks, and failed evidence.
The next surface extension needs a distinct condensed inventory and an explicit atom/momentum/energy account before thermal coupling.
Physical site capacity, rates, coverage laws, and matched measurements remain open.
This evidence supports part of S-01.05 and G-04/G-05/G-06; full-study acceptance remains open.

## Repository checks

`npm run typecheck`, `npm run typecheck:infrastructure`, `npm run build`, `npm run check:site`, and `git diff --check` passed.
The existing build chunk-size warning remains. No browser execution path changed.
