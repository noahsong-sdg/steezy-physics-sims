# Local radial sampling and directional energy

## Result

All 48 native SPARTA runs completed.
All 240 local analytic checks and 540 paired refinement checks pass the declared budgets.
The campaign measures four annuli at five times for collision strengths 0, 1, and 10.
It uses four independent keys and four settings that vary timestep, particle count, and grid spacing separately.

These are numerical checks within the conditional single-species model.
They do not establish experimental agreement or complete local distribution accuracy.

## Independent local reference

The [protocol](../../requirements/studies/S-01-SPARTA-LOCAL.md) derives the surviving inventory inside a final disk from two-circle overlap.
The initial transverse position is uniform in area, and initial velocity is Maxwellian.
An endpoint inside the convex cylinder implies that its straight path did not leave earlier.
Integration over transverse speed gives local inventory and transverse kinetic energy.
The independent axial factors give axial survival and energy.
Subtraction between adjacent final disks gives each annulus.

The reference checks annular inventory and raw axial and transverse energy separately.
It can detect opposing directional errors hidden by total energy.
These moments include flow energy. They are not thermal temperatures.
The annular sums reproduce the earlier independent whole-cylinder inventory and energy reference within the declared 1e-10 absolute criterion.

SPARTA reports weighted grid number density and raw squared velocity components.
The input integrates these quantities over each annulus using swept cell volumes.
The audit normalizes inventory by the prescribed initial physical number.
Energy uses that number times kT.
Uncertainty comes from independent run keys; particles produced by cloning are not treated as independent samples.

## Measured sampling limit

The finest setting starts with 16 particles per cell.
At final q=1, the measured averages across four keys are:

| Collision strength | Mean particles per axis cell | Empty cells | Cells with fewer than two particles |
| --- | --- | --- | --- |
| 0 | 4.84 | 12.40% | 21.47% |
| 1 | 5.87 | 7.24% | 15.34% |
| 10 | 5.13 | 2.82% | 9.08% |

These fractions refer to all computational cells; axis means refer to axis-adjacent cells.
The measurement confirms that initial occupancy does not guarantee adequate sampling after particle removal.

The 0.005 absolute budget uses initial whole-cylinder inventory or energy normalization.
It does not guarantee 0.5% relative accuracy inside a small annulus.
The campaign therefore supports the declared moment screens, not a high-precision local prediction.
Four annuli also do not resolve all spatial structure.

The next sampling study must increase the final-time local population and use local decision budgets.
It must examine velocity-distribution shape and the effect of clone correlation.
The physical angular law, full 10 Pa resolution, ionization, electrical drive, and material wall interactions remain separate open requirements.

## Evidence and reproduction

The [evidence file](../../../output/graduate-sparta-local-20261130/evidence.json) retains every comparison, occupancy diagnostic, and source identity.
Inputs, native logs, and timing/memory outputs are retained for each run.

```sh
/Users/noahs/Developer/salamander-env/envs/moose/bin/python scientific/continuous-extraction/audit_sparta_local.py
```

Six malformed log controls and four malformed manifest controls are rejected.
The controls include stale schemas or settings, missing data, duplicate data, and nonfinite values.
No app physics changes are included.

## Sources

- [SPARTA grid moment definitions](https://sparta.github.io/doc/compute_grid.html).
- [SPARTA radial particle weights](https://sparta.github.io/doc/global.html).

## Software checks

The local audit passes, including ten malformed-data regression controls.
`npm run typecheck`, `npm run typecheck:infrastructure`, `npm run build`, and `npm run check:site` pass.
The build retains its existing large-chunk warning.
The staged whitespace check passes.
