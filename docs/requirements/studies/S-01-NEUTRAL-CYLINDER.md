# S-01: Spatial neutral cylinder pilot

## Scope

Add positions and fully absorbing walls to the conditional equal-mass neutral model.
Use radius 1, length 20/3, unit initial Gaussian velocity variance, and uniform initial positions.
There are no forces, emission, feed, film energy, or plasma coupling.
Let q be time in radius/thermal-speed units.
Let eta = initial number density times K_iso(thermal speed) times radius/thermal speed.
Eta = 0 is the verified collisionless limit. This pilot does not cover the initial dense 10 Pa scenario.

## Execution path

Reuse the production contact and polynomial source files for every straight-line wall contact.
Their zero-field path requires mass and charge identifiers; the fields are zero, so no Lorentz force acts.
Reuse the neutral elastic law and the closed-cell collision operation.
Extract that operation without changing the previous closed-cell CSV output.
Split each step into half drift, local collisions for one step, and half drift.
Stop particles at their first hit and retain captured kinetic energy separately.

Use annular-sector cells with equal increments in radius squared, angle, and axial position.
Each cell volume is exactly cylinder volume divided by cell count.
For a cell, multiply each pair's normalized rate by eta times total cell count divided by initial particle count.
This retains the initial physical particle weight as particles disappear.
Do not renormalize the remaining gas back to its initial density.

## Declared pilot and gates

Use eta = 0, 0.1, 1; alpha = 1, 1.5, 2; keys 1 through 4; and final q = 1.
Use four settings:

- Base: N=4096, 20 steps, cells (nr,ntheta,nz)=(2,8,8).
- Time check: N=4096, 40 steps, cells (2,8,8).
- Cell check: N=4096, 40 steps, cells (4,16,16).
- Count check: N=16384, 40 steps, cells (4,16,16).

There are 144 final rows. The sparse fine-cell occupancy remains an explicit pilot limitation.
For every row, require initial count = captured + remaining count exactly.
Require captured plus remaining kinetic energy to match initial energy within 1e-11 relative error.
At eta = 0, require no collisions and compare surviving count and energy with independent cylinder quadrature.
Use six between-key standard errors plus 0.01 absolute error, normalized by initial count and kT.
For each eta/alpha, compare adjacent settings using paired-key differences and the same statistical-plus-absolute budget.
Do not interpret a passing two-level pilot screen as asymptotic convergence or dense-gas admission.
Retain failed pilot comparisons without changing the budgets.
Reject stale, incomplete, duplicate, nonfinite, or undeclared persisted rows.
Record collision attempts, accepted events, surviving energy, captured energy, and initial energy.

Add tests for cell assignment, exact cell-volume partition, particle-weight scaling, and invalid settings.
Keep the prior closed-cell output byte-identical.
Physical angular calibration, dense-gas refinement, spatial reference comparisons, and app admission remain open.
