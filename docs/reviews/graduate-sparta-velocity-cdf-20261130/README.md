# Local velocity cumulative fractions

## Purpose

Inventory and energy moments do not uniquely determine a velocity distribution.
This study adds weighted cumulative inventories at four speed thresholds in each of four annuli.
It separates absolute axial speed from transverse speed.
The [protocol](../../requirements/studies/S-01-SPARTA-VELOCITY-CDF.md) defines inputs, equations, and numerical budgets before the runs.

## Independent collisionless reference

The reference integrates the overlap between the initial cross section and a displaced final disk.
For a transverse speed threshold, it truncates the radial speed integral.
For an axial threshold, it truncates the axial survival integral.
Subtraction between adjacent disks gives each annulus.
Independent checks recover zero threshold, initial Gaussian and Rayleigh fractions, and the infinite-threshold annular inventory.

For the whole cylinder, the initial fraction with transverse speed below sigma is 39.35%.
At final q=1, the collisionless survivor fraction is 73.16%.
Here sigma is sqrt(kT/m) for the initial gas.
The change comes from preferential removal of faster particles, not collisions or thermal contact.
A fixed Maxwellian assumption can therefore give the wrong survivor distribution despite a correct energy ledger.
This is a conditional analytic result, not a measured device result.

## Method and interpretation

The campaign adds diagnostics to the retained local-precision inputs.
Physical inputs, collision law, numerical settings, and random keys remain fixed.
SPARTA grid2part supplies each particle's current radial cell weight.
Weighted particle sums then give the cumulative physical inventory.
Unweighted computational counts would give the wrong physical fractions under radial weighting.

The audit requires exact equality with the previous annular moments, occupancy, and computational counts at all 480 snapshots.
This detects changes to those retained observables. It does not compare every particle trajectory.
It estimates error across eight independent runs, not across correlated cloned particles.

The agreement allowance is 1% of local annular inventory plus six standard errors.
The separate precision requirement limits six standard errors to 5% of local annular inventory.
These are budgets for cumulative fractions within an annulus.
They do not guarantee small relative error for a rare tail probability.
They also do not provide a formal confidence guarantee.

## Reproduction

Use the [retained evidence](../../../output/graduate-sparta-velocity-cdf-20261130/evidence.json), native inputs, and logs.

```sh
/Users/noahs/Developer/salamander-env/envs/moose/bin/python scientific/continuous-extraction/audit_sparta_velocity_cdf.py
```

The audit rejects malformed logs, altered numerical settings, changed templates, and incomplete campaigns.
It checks cumulative bounds and monotonicity as well as numerical agreement.

## Limits

Four thresholds test selected parts of the speed distribution.
They do not establish all velocity tails, signed flows, angular correlations, or the complete distribution.
The collisional cases have refinement comparisons; the independent analytic comparison is collisionless.
Physical cross sections, full-density convergence, electrical drive, and material wall interactions remain open.
No app physics changes are included.

## Sources

- [SPARTA particle access to cell quantities](https://sparta.github.io/doc/variable.html).
- [SPARTA axisymmetric coordinates](https://sparta.github.io/doc/Section_howto.html).

## Result

All 96 native runs completed.
All 640 analytic checks, 1440 refinement checks, and 480 final-setting precision checks pass.
The largest six-standard-error estimate is 4.107% of local annular inventory, below the declared 5% target.
The audit confirms exact agreement with retained moments, occupancy, and counts at all 480 snapshots.
Five malformed-log controls and five malformed-manifest controls are rejected.
A separate regression confirms that agreement can pass while precision fails.

Observed peak resident memory spans 18661376 to 59555840 bytes.
Per-run elapsed times span 0.68 to 5.26 seconds.
These measurements include the added diagnostic work and describe only the local serial campaign.

## Software checks

The velocity cumulative audit passes, including ten malformed-data controls and the agreement-versus-precision regression.
`npm run typecheck`, `npm run typecheck:infrastructure`, `npm run build`, and `npm run check:site` pass.
The build retains its existing large-chunk warning.
The staged whitespace check passes.
