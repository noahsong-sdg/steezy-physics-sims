# Radial transport and reversible side-wall inventory

## Decision and cause

Keep this reference outside live app predictions.
The prior radial calculation reflected atoms at the outer boundary.
Its uniform-box surface extension could not represent transport from the vessel interior to the wall.
In simple terms, a wall can only capture atoms that reach it.
The new calculation places reversible exchange at the outer radial cell and retains each isotope's surface inventory.

This implements the [declared radial protocol](../../requirements/studies/S-01-RADIAL-SURFACE.md).
It retains the existing flux discretization and positive tridiagonal elimination.
The original step calls the extended step with zero boundary source and sink.
This small extension avoids a duplicate radial solver and preserves the original reflecting calculation.
It does not change browser execution or admit a material transfer law.

## Boundary account

The side-wall sink uses last-cell mean concentration, with the cell-volume factor required under mesh refinement.
The surface supplies atoms only from its own inventory.
Backward Euler treats both directions at the same endpoint.
Eliminating the surface unknown produces a positive boundary source and sink for the gas solve.
The recovered surface endpoint uses the same gas endpoint.
Product and tails collection use those endpoint gas inventories too.
Thus gas, surface, product, and tails close one isotope account.

The last-cell mean is an approximation to wall concentration.
No exact Robin-face accuracy, end-wall transfer, or resolved near-wall layer is claimed.
The surface has no capacity, chemistry, latent heat, or coverage dependence.
Rotation and temperature remain prescribed, and diffusivity remains fixed.
No surface momentum or thermal feedback is solved.
The distributed feed and half-volume removal regions are not actual inlet/outlet geometry.
Equal specified transfer rates are not evidence of isotope-independent lithium surface behavior.

## Numerical results

All 90 declared cases pass their numerical criteria.
Each case receives six available reference inventories, including the initial gas.
The maximum isotope balance residual is 6.43e-14 relative to available isotope inventory.

| Comparison | Maximum inventory difference / available isotope inventory | Maximum relative difference in purity, recovery, or rate |
| --- | ---: | ---: |
| Last spatial refinement | 0.002739 | 0.003157 |
| Last time refinement | 2.374e-5 | 0.0001300 |
| Independent continuous-time reference | 2.375e-5 | 0.0001300 |

Inventory differences pass the declared 0.005 budget. Observable differences pass the declared 0.01 budget.
Spatial resolution dominates this campaign's remaining numerical differences.
The independent calculation constructs the full radial/surface/collection generator and evaluates its matrix exponential.
It verifies time evolution and coupling of the stated spatial discretization.
It is not an independent physical boundary model or an experimental validation.

## Conditional collection tradeoff

The following finest results use residence time 0.5 s and a run duration of five residence times.
Rate uses reference inventory per second, not apparatus atoms per second.
These are sensitivity cases, not measured surface coefficients.

| Adsorption frequency × residence time | Desorption frequency × residence time | Instantaneous product purity | Integrated light recovery | Final product rate | Total surface inventory |
| --- | --- | ---: | ---: | ---: | ---: |
| 0 | 0 | 0.0783080 | 0.346864 | 0.804178 | 0 |
| 1 | 0 | 0.0796279 | 0.197003 | 0.406071 | 3.05532 |
| 1 | 1 | 0.0787458 | 0.281383 | 0.722950 | 1.20903 |
| 100 | 0 | 0.0785769 | 0.0850886 | 0.169052 | 5.16945 |
| 100 | 1 | 0.0789050 | 0.0903934 | 0.190363 | 5.05505 |

Wall exchange can increase purity while reducing recovery and rate in this model.
Purity alone therefore does not rank the conditional collection performance.
Surface storage is part of the atom account, not unexplained loss.
This result does not establish actual lithium uptake, surface selectivity, or device production.

## Regression and input checks

Ten Rust tests pass, including five inherited radial tests.
New tests cover the zero-boundary step, closed gas/surface conservation, empty-surface behavior, zero-rotation composition, and invalid inputs.
Fifteen inherited momentum/thermal tests pass after the shared-step change.
The original 27-row radial campaign remains byte-identical to its retained baseline.
All zero-wall cases also match the original outputs exactly.

The first exact zero-wall comparison failed at instantaneous purity.
The new runner divided by residence time where the original multiplied by its reciprocal.
This changed floating-point operation order without changing the equation.
The runner now uses the original feed, collection, and rate arithmetic order.
The exact comparison then passed without relaxing its criterion.
The initial failure is recorded in the retained evidence directory.

The audit rejects duplicate cases, missing cases, and the prior campaign schema.
It retains the full numerical comparison record before evaluating the acceptance decision.

## Reproduction and remaining requirements

```sh
/Users/noahs/.cargo/bin/rustc --edition=2021 --test scientific/continuous-extraction/radial_surface.rs -o /tmp/radial-surface-tests
/tmp/radial-surface-tests
/Users/noahs/.cargo/bin/rustc --edition=2021 -O scientific/continuous-extraction/radial_surface.rs -o /tmp/radial-surface
/tmp/radial-surface > output/graduate-radial-surface-20261129/results.csv
OPENBLAS_NUM_THREADS=1 /Users/noahs/Developer/salamander-env/envs/moose/bin/python scientific/continuous-extraction/audit_radial_surface.py
```

Results, audit comparisons, input/source hashes, test logs, and baseline output remain in `output/graduate-radial-surface-20261129/`.
This supports part of S-01.05/S-01.06 and their numerical requirements.
Physical surface parameters, local continuum applicability, surface momentum/energy, actual flow geometry, and experimental comparison remain open.
Full-study acceptance and learner assessment remain open.

## Repository checks

`npm run typecheck`, `npm run typecheck:infrastructure`, `npm run build`, `npm run check:site`, and `git diff --check` passed.
The existing build chunk-size warning remains.
There is no changed browser execution path in this offline reference.
