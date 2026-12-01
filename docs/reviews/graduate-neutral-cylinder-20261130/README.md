# Spatial neutral cylinder pilot

## Problem and cause

The closed-cell model had no positions or wall loss.
It could not test spatial collision locality or the effect of collisions on survival.
The collisionless reference could not answer those questions either.
A spatial particle calculation must keep the physical particle weight as the gas disappears.
Renormalizing survivors to the initial density would overestimate late collision rates.

## Change

The offline Rust pilot now combines drift, local neutral collisions, and first-wall capture.
It directly includes the production contact and polynomial source files.
Its small parent context preserves the production constants and scaled norm calculation.
The zero fields make the required charge identifier dynamically inactive.
It does not add another wall-contact algorithm.

The closed-cell collision loop is now a reusable local operation with an explicit pair-rate multiplier.
Its original 192-row campaign remains byte-identical under `cmp`.
The cylinder uses this operation and the existing elastic neutral law.
Half drift, local collisions, and half drift give the declared symmetric time partition.
Each annular-sector cell has the exact same volume.
The pair-rate multiplier uses the initial particle count and the exact total-to-cell volume ratio.
Captured particles leave the gas permanently. Their kinetic energy remains in a separate ledger.

The [protocol](../../requirements/studies/S-01-NEUTRAL-CYLINDER.md) records all cases, budgets, and limits.

## Results

All 144 rows pass exact particle accounting and the 1e-11 relative kinetic-energy budget.
Maximum energy closure error is 1.33e-14.
At zero collision strength, all cases have zero collisions and match independent spatial-overlap quadrature.
All adjacent timestep, cell, and particle-count pilot screens pass.
The largest adjacent-setting mean difference is 0.004765 in initial-particle or initial-kT units.
The screen combines a 0.01 absolute budget with six between-key standard errors.
It is a two-level pilot screen, not an asymptotic convergence result.

At the highest-count setting, mean survival fractions are:

| Collision strength eta | Alpha 1 | Alpha 1.5 | Alpha 2 |
| --- | --- | --- | --- |
| 0 | 0.286972 | 0.286972 | 0.286972 |
| 0.1 | 0.287430 | 0.286835 | 0.287079 |
| 1 | 0.286407 | 0.287262 | 0.288589 |

These are conditional finite-sample results at q=1.
They do not establish that angular-law choice is negligible at larger collision strengths or later times.
The evidence JSON retains the individual uncertainty screens and collision counts.
All 20 imported/new Rust tests pass. Four malformed persisted-data controls are rejected.
New tests check cell-center assignment across all sectors, integrated cell volume, fixed particle weight, and invalid settings.
Local-kernel tests cover empty, single-particle, cold, and zero-weight cells.

## Remaining physical and numerical requirements

The fine grid has 1024 cells. Its initial mean occupancy is 4 or 16 for the two fine-grid particle counts.
At the higher count, final mean occupancy is about 4.6 and is spatially nonuniform.
This limits the present statistical and spatial evidence.
The pilot only reaches eta=1.
Under the existing conditional 10 Pa, 500 K, radius 0.12 m, 7 u mapping, the fitted isotropic law gives eta about 329.4.
The audit records that conversion. It is not a measured collision strength.
Thus this pilot does not simulate the full operating-density transition.

Increase collision strength in stages and resolve the corresponding collision length and boundary gradients.
Refine particle occupancy with cell size and use enough independent histories for the intended output budget.
Add an independent spatial collision benchmark before physical admission.
Retain all three angular cases until physical data select or bound their effect.
Gas emission, film response, neutral/plasma exchange, and experimental validation remain open.
No new physical result enters the app.

## Reproduction

Compile `scientific/continuous-extraction/neutral_cylinder.rs` with Rust 1.100.1, edition 2024, and optimization.
Run the executable into the retained `results.csv`.
Compile the same source with `--test -O` and run its tests.
Run `audit_neutral_cylinder.py` with the local MOOSE environment Python.
The output directory retains the campaign, independent comparisons, source hashes, tests, and final repository check logs.
Retained logs have trailing whitespace removed without changing their results.

`npm run typecheck`, `npm run typecheck:infrastructure`, `npm run build`, and `npm run check:site` pass.
`git diff --check` passes. The build retains the existing large-chunk warning.
