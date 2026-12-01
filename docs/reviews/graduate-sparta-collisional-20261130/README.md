# Matched conditional SPARTA collision study

## Result

All 192 native SPARTA runs completed. All 72 survival and energy refinement checks pass the declared paired-key budget. All 12 survival and energy checks against the Rust spatial solver pass the declared independent-sampling budget.

The largest absolute SPARTA-minus-Rust survival difference is 0.001992 of the initial particle count. The largest absolute energy difference is 0.001380 in units of initial particle count times kT. These are observed differences, not uncertainty bounds.

## Method and evidence

The [protocol](../../requirements/studies/S-01-SPARTA-COLLISIONAL.md) defines the inputs and criteria. The retained [evidence](../../../output/graduate-sparta-collisional-20261130/evidence.json) contains every check and file identity. The campaign uses four resolutions, four independent keys, three angular laws, and four collision-strength settings. The independent Rust comparison covers the two shared strengths, 0.1 and 1.

The rate preflight matches all 12 retained Rust calibration rows to relative error below 1e-12. SPARTA uses its native axisymmetric movement and majorant collision frequency implementation. Rust uses three-dimensional collision cells and split movement. Both use the same conditional elastic rate and angular law, an initially uniform 500 K gas, and absorbing boundaries.

## Limits

Passing this finite refinement screen does not establish asymptotic convergence. At the largest setting, the initial mean is 8.53 particles per cell, but the expected initial count in an axis-adjacent cell is only 0.178. Counts fall as particles leave. These runs do not establish local distribution accuracy near the axis.

The angular laws share a viscosity calibration. They are competing conditional models, not measured lithium differential cross sections. The campaign has no feed, electrical drive, ionization, isotope mixture, or material wall interaction.

The proposed 10 Pa initial condition corresponds to collision strength about 329. This campaign stops at 10. Its results do not qualify that condition or company-device performance. A population and spatial-resolution study remains necessary before stronger use.

## Parser change and regression checks

The earlier log parser required zero collisions. This correctly enforces its original collisionless domain, but prevents use with collisional runs. An explicit parameter now permits collisional summaries; the default still requires zero collisions. The new audit separately requires positive accepted collisions and accepted counts no larger than attempts.

Regression checks confirm that the default rejects a positive-collision log and accepts all 16 original collisionless runs. Missing, duplicated, stale-resolution, and nonfinite-density campaign records are rejected.

## Reproduce

Use the isolated scientific Python environment:

```sh
/Users/noahs/Developer/salamander-env/envs/moose/bin/python scientific/continuous-extraction/audit_sparta_collisional.py
```

The audit reads retained runs; it does not rerun the native solver. The driver records the source revision and native executable identity for a new run. Preserve existing evidence before creating any later campaign.

## Software checks

The collisional audit passes, including the parser and persisted-record regression controls.
`npm run typecheck`, `npm run typecheck:infrastructure`, `npm run build`, and `npm run check:site` pass.
`git diff --cached --check` passes. The build retains its existing large-chunk warning.
These checks do not establish experimental agreement or browser runtime behavior.
