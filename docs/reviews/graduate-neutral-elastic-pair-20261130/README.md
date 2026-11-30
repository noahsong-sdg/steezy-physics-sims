# Elastic neutral-pair reference

## Problem and cause

The conditional neutral model had a rate and angular law but no velocity update.
The existing charged-particle kernel uses a Coulomb law and positive charge identifiers.
It cannot supply the required neutral scattering distribution.
Without a separate neutral operation, a future gas calculation would use the wrong angular law.

## Change

The existing offline neutral-law module now includes equal-mass elastic scattering.
It keeps the pair center velocity and relative speed fixed while it samples the declared VSS angle.
An orthonormal basis uses the Cartesian axis least aligned with the relative velocity.
This avoids an axis singularity without changing the angular distribution.
Zero relative speed returns the original pair after input validation.

This is a small extension to the existing calibration module.
It reuses its cosine law and does not duplicate the rate normalization.
It leaves the app and charged-particle behavior unchanged.
The [protocol](../../requirements/studies/S-01-NEUTRAL-ELASTIC-PAIR.md) records the scope, derivation, cases, and budgets.

The angular definition follows [SPARTA's VSS documentation](https://sparta.github.io/doc/collide.html).
The [SPARTA source](https://raw.githubusercontent.com/sparta/sparta/master/src/collide_vss.cpp) supplies an implementation cross-check for the sampled cosine.
No SPARTA implementation code is incorporated in this operation.

## Results

All 216 declared pair cases pass independent NumPy checks.
Maximum normalized residuals are:

| Quantity | Maximum residual |
| --- | --- |
| Pair momentum | 2.23e-16 |
| Pair kinetic energy | 5.75e-16 |
| Relative speed | 3.15e-16 |
| Scattering cosine | 1.12e-16 |
| Four-azimuth transverse mean | 1.19e-16 |

Each residual passes the predeclared 1e-12 budget.
Equal-velocity pairs remain unchanged exactly.
All eight Rust tests pass, including four new elastic-pair tests.
The new tests cover common drift, invalid inputs, zero relative speed, axes, and generic directions.
The independent loader rejects stale, incomplete, duplicate, and nonfinite persisted rows.
The previous 12-row viscosity calibration remains byte-identical under `cmp`.
Its standalone compile now warns about the unused elastic operation. The pair campaign uses that operation.

## Limits

This reference verifies one equal-mass pair event, not collision selection or a gas time history.
It does not determine the physical lithium angular parameter or wall capture law.
Unequal-mass isotope scattering is outside this operation's scope.
Before wall-loss integration, verify collision selection rates and thermal equilibrium in a closed gas cell.
Then check cell size, timestep, particle count, and the collisionless limit in the absorbing cylinder.
Keep the three angular cases as conditional sensitivity cases until physical evidence selects or bounds them.

## Reproduction and repository checks

Compile `neutral_elastic_pair.rs` with Rust 1.100.1, edition 2024, and run it into the retained `results.csv`.
Compile the same source with `--test` and run its eight tests.
Run `audit_neutral_elastic_pair.py` with the local MOOSE environment Python.
Use the files under `scientific/continuous-extraction` for these commands.
Results, independent checks, source hashes, and logs are in `output/graduate-neutral-elastic-pair-20261130`.
Retained logs have trailing whitespace removed without changing their results.

`npm run typecheck`, `npm run typecheck:infrastructure`, `npm run build`, and `npm run check:site` pass.
`git diff --check` passes. The build retains the existing large-chunk warning.
