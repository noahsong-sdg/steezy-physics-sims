# Local wall moment reference

## Result and scope

All 1296 cases pass independent Gaussian quadrature at the declared 1e-10 normalized budget.
All seven Rust tests pass.
This establishes a conditional local boundary calculation.
It does not establish the gas distribution, surface chemistry, or separator performance.

## Execution path and reason

The current uniform surface model removes bulk-average energy and angular momentum per captured atom.
Its thermal extension shares that convention.
The existing gas–wall review derives a different local incident-energy moment.
No corresponding local Rust implementation existed in the inspected numerical references.
The new module supplies that missing boundary calculation.
It does not silently change the spatial assumptions of the existing uniform model.

A wall samples atoms in proportion to their normal crossing speed.
Fast normal atoms therefore contribute more often than slow atoms.
The incident thermal energy is 2kT per crossing atom, rather than the bulk average 3kT/2.
Tangential drift adds m u²/2 in the laboratory frame.
Angular momentum uses the actual boundary radius and local tangential velocity.

The independent reference integrates the normal, tangential, and energy moments of Gaussian velocity distributions.
The [protocol](../../requirements/studies/S-01-WALL-MOMENTS.md) records the assumptions, derivation, campaign, and normalization before execution.
The [earlier wall review](../v56-gas-wall-physics.md) supplies the original project derivation and limitations.

## Evidence

| Moment | Maximum normalized error |
| --- | --- |
| Incident particles | 2.944e-16 |
| Net particles | 3.262e-16 |
| Angular momentum | 5.713e-16 |
| Laboratory energy | 8.205e-16 |

Tests check the crossing-weighted energy, equal-flux heat identity, comoving equilibrium, rotation reversal, and moving-frame energy transformation.
They also check independent return into empty gas and invalid domains.
The persisted campaign loader rejects duplicate, missing, stale-schema, and nonfinite rows.
The evidence record contains individual comparisons and source/input hashes.

```sh
/Users/noahs/.cargo/bin/rustc --edition=2021 --test scientific/continuous-extraction/wall_moments.rs -o /tmp/wall-moments-tests
/tmp/wall-moments-tests
/Users/noahs/.cargo/bin/rustc --edition=2021 -O scientific/continuous-extraction/wall_moments.rs -o /tmp/wall-moments
/tmp/wall-moments > output/graduate-wall-moments-20261130/results.csv
/Users/noahs/Developer/salamander-env/envs/moose/bin/python scientific/continuous-extraction/audit_wall_moments.py
```

Outputs are in `output/graduate-wall-moments-20261130`.
`npm run typecheck`, `npm run typecheck:infrastructure`, `npm run build`, `npm run check:site`, and `git diff --check` pass.
The existing build chunk-size warning remains.
No app execution path or prior reference output changes.

## Interpretation exercise

Predict the exchange when gas and wall temperatures are equal, particle return equals incidence, and gas rotates faster than the wall.
Does zero net particle transfer imply zero torque or zero wall heat?

No. The equal particle counts can carry different angular momentum and energy.
Subtract wall mechanical power from laboratory energy transfer before interpreting heat.
The derived equal-flux heat includes the positive slip term `J m (u - uw)² / 2`.
The laboratory energy transfer itself need not equal this heat.

Now let the wall retain atoms.
Why does the same equal-flux heat formula no longer close the wall energy account?

Wall inventory changes. Its stored mass energy and binding energy must enter the balance.
The new reference therefore exports particle, angular momentum, and laboratory energy fluxes separately.
It does not label net deposition energy as wall heat.

These worked answers support instruction. No independent learner assessment occurred.

## Remaining coupling gate

Use a resolved or justified local wall density and velocity distribution.
Use applicable capture and emission laws to determine the separate particle fluxes.
Include film inventory and binding energy consistently.
Reconcile microscopic drag with existing prescribed drag before adding heat.
A duplicate drag contribution would count the same dissipation twice.
Keep measured surface coefficients, discharge applicability, coupled convergence, and device validation open.
