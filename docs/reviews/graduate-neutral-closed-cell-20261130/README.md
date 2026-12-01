# Closed homogeneous neutral collision reference

## Problem and cause

The pair operation verified individual elastic events but did not select collision partners or event times.
Pair conservation alone cannot establish the correct collision count or equilibrium distribution.
A velocity-dependent collision rate needs a matching stochastic selection process.

## Change

An offline Rust calculation now evolves one homogeneous cell through continuous-time collision events.
It reuses the existing conditional rate, elastic update, and Philox generator.
The event process selects distinct partners uniformly and accepts them by a rate-to-majorant ratio.
An invariant energy bound supplies the majorant for every pair.
A failed bound stops the calculation; the code does not clip an invalid probability.

The [protocol](../../requirements/studies/S-01-NEUTRAL-CLOSED-CELL.md) derives the intensity, weight convention, and expected count.
The continuous-time process avoids a fixed collision timestep in this homogeneous reference.
This isolates collision selection before introducing spatial transport and splitting error.
[SPARTA documentation](https://sparta.github.io/doc/collide.html) supplies the VSS model and pair-selection context.
This reference is not a SPARTA comparison run.

## Evidence

The campaign contains 96 histories and 192 initial/final rows.
It uses two particle counts, three angular laws, and 16 independent Philox keys per group.
Initial Gaussian samples retain their drift and energy variations.
The campaign does not force each sample onto an identical energy shell.

All group collision-count means pass the predeclared statistical screen.
An independent SciPy quadrature computes the expected relative-speed collision rate.
The count includes the finite-N factor N-1 under the declared numerical weight convention.
The analysis uses between-history standard errors, not an independent-Poisson assumption for all accepted events.

All initial and final group velocity moments pass their equilibrium screens.
The checked moments include each velocity component, each squared component, and total speed to the fourth power.
Final energy drift is at most 8.62e-16; final mean-momentum drift is at most 1.74e-16.
Both pass the 1e-11 budgets.
The exact comparisons and statistical limits are in `output/graduate-neutral-closed-cell-20261130/evidence.json`.

All 12 tests pass: three new cell tests, eight existing law/pair tests, and the existing Philox test.
Four malformed persisted-data controls are rejected.
The earlier 12-row calibration and 216-row elastic-pair outputs remain byte-identical under `cmp`.
The standalone calibration compile retains its unused elastic-operation warning; the collision calculation uses that operation.

## Interpretation and next step

These checks support the homogeneous stochastic implementation within its declared model.
They do not establish a physical lithium angular law, diffusion coefficient, or measured gas evolution.
Statistical screening is separate from experimental validation.
The calculation has no positions, walls, spatial cells, or neutral/plasma coupling.
The next calculation must add spatial motion and local collisions, then refine cells, timestep, and particle count.
It must retain the independent collisionless cylinder limit and compare all three conditional angular cases.
No new physical result enters the app.

## Reproduction

Compile `scientific/continuous-extraction/neutral_closed_cell.rs` with Rust 1.100.1 and edition 2024.
Run the executable into the retained `results.csv`.
Compile the same source with `--test` and run the tests.
Run `audit_neutral_closed_cell.py` with the local MOOSE environment Python.
The output directory retains CSV files, evidence hashes, comparisons, test output, and repository check logs.
Retained logs have trailing whitespace removed without changing their results.

`npm run typecheck`, `npm run typecheck:infrastructure`, `npm run build`, and `npm run check:site` pass.
`git diff --check` passes. The build retains the existing large-chunk warning.
