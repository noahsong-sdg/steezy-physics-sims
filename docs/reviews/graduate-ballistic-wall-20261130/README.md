# Collisionless first-wall survival in a cylinder

## Decision

The collisionless reference passes its independent quadrature and refinement checks for all 54 rows.
Five Rust tests pass, including the initial wall-loss slope and crossing-energy limit.
The result demonstrates a velocity-distribution effect that a constant loss-rate correction cannot represent.
It does not solve the collisional-to-kinetic transition or validate a real surface.

## Problem, cause, and reference construction

The [operating-inventory screen](../graduate-wall-operating-20261130/README.md) reaches large bulk Kn as gas leaves the gas phase.
Its incident Maxwellian distribution remains prescribed throughout the calculation.
Numerical conservation cannot establish that collisions maintain this distribution.
In simple terms, fast atoms can reach a wall and leave before the remaining atoms recover their initial speed distribution.

The new reference starts atoms uniformly in a cylinder with independent Maxwellian initial velocities.
Atoms travel in straight lines and stick at their first wall hit.
There are no collisions, forces, emission, reflection, or external gas bath.
The cylinder is convex, so straight-line endpoint survival is equivalent to first-hit survival.
This gives a deterministic spatial-overlap calculation without particle noise or timestep error.

Radial survival uses the overlap of two displaced disks.
Axial survival uses the overlap of two displaced intervals.
Their independent velocity integrals multiply to give total survival.
Speed-squared weighted integrals give surviving kinetic energy.
The [protocol](../../requirements/studies/S-01-BALLISTIC-WALL.md) supplies the equations and normalization.

This reference is preferable to adding an arbitrary correction to the uniform loss coefficient.
It tests a demonstrated missing limit with explicit geometry and velocity selection.
The existing Maxwellian and phase-energy calculations remain unchanged for comparison.

## Results

Use the separator aspect ratio `L/R = 20/3`.
Define `q = sigma t/R`, where `sigma² = kT/m` uses the initial temperature.
The initial mean energy is 1.5 kT per atom.
The surviving population does not remain Maxwellian; its mean energy is not a complete temperature description.

| q | Collisionless surviving fraction | Fixed-Maxwellian surviving fraction | Survivor mean energy (kT) |
| --- | --- | --- | --- |
| 1 | 0.287274 | 0.399490 | 0.794906 |
| 2 | 0.084339 | 0.159592 | 0.458344 |
| 5 | 0.009121 | 0.010175 | 0.140958 |
| 10 | 0.001276 | 0.000104 | 0.040163 |

Both descriptions have the same initial loss slope from the surface-area Maxwellian crossing flux.
The initial captured mean kinetic energy is 2 kT, consistent with the local wall-moment reference.
At later times, spatial depletion and preferential loss of fast atoms alter the flux.
Slow atoms give a late survival tail that differs from exponential loss.
The fixed-Maxwellian model does not overestimate or underestimate survival in one direction for every time.
A constant sticking multiplier cannot reproduce the full survival and energy evolution.

This comparison starts collisionless at time zero.
It is not a prediction of the initially collisional 10 Pa case.
That case needs a spatial kinetic model that changes collision frequency as density changes.
The fully absorbing wall is also a declared limit, not measured lithium-on-steel behavior.

## Verification

Rust uses midpoint quadrature for radial and axial velocity integrals.
The speed integration stops at the smaller geometric limit or 12 thermal standard deviations.
The radial omitted probability is at most exp(−72), and its omitted speed-squared moment is at most 146 exp(−72).
These tail terms are negligible relative to the declared numerical budgets.
The Python reference integrates to the full radial geometric limit and uses analytic Gaussian axial moments.
It does not use the Rust midpoint results to construct its reference.

| Check | Maximum error in initial-atom/initial-kT units | Declared limit |
| --- | --- | --- |
| Independent survival | 1.428e-6 | 1e-4 |
| Independent surviving energy | 7.119e-7 | 1e-4 |
| Survival refinement change | 2.141e-5 | 1e-4 |
| Energy refinement change | 1.068e-5 | 1e-4 |

The acceptance norms use initial atoms and initial kT, not relative error in a small late survivor population.
The evidence also records relative errors as separate diagnostics.
All resolution levels pass the declared positivity, upper-bound, monotonicity, and exact initial-limit checks.
The Rust tests check overlap limits, initial kinetic energy, initial loss/crossing-energy slopes, survivor energy loss, and invalid inputs.
The persisted-input controls reject stale schemas, duplicate cases, missing cases, and nonfinite fields.

## Reproduction

```sh
/Users/noahs/.cargo/bin/rustc --edition=2021 --test scientific/continuous-extraction/ballistic_wall.rs -o /tmp/ballistic-wall-tests
/tmp/ballistic-wall-tests
/Users/noahs/.cargo/bin/rustc --edition=2021 -O scientific/continuous-extraction/ballistic_wall.rs -o /tmp/ballistic-wall
/tmp/ballistic-wall > output/graduate-ballistic-wall-20261130/results.csv
/Users/noahs/Developer/salamander-env/envs/moose/bin/python scientific/continuous-extraction/audit_ballistic_wall.py
```

The output directory retains raw rows, analytic/quadrature comparisons, relative-error diagnostics, budgets, and input hashes.
No app execution path or prior solver changes.

## Remaining physical requirements

Resolve spatial incident and emitted distributions with a supported collision operator and wall law.
Verify the collisionless reference and a separate collisional limit before interpreting intermediate-density results.
Then assess rotation, force fields, feed/extraction, thermal feedback, and actual surface uncertainties.
Keep the kinetic limit separate from a measured device prediction or app admission.

## Final software checks

`npm run typecheck`, `npm run typecheck:infrastructure`, `npm run build`, `npm run check:site`, and `git diff --check` pass.
The existing build chunk-size warning remains.
