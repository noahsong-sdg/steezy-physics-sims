# Directional radiation sensitivity control

Declared 2026-11-30 before implementation and tests.

Completed 256/512 pairs retain some unresolved spatial errors.
The compact analytic evaluator still stores dense field derivatives and a dense Newton Jacobian.
Those arrays grow quadratically with cell count.
This separate component tests one directional field derivative without constructing the full derivative matrix.
It is preparation for lower-memory methods; no coupled solver change is admitted by this control.

For arbitrary local depth and source changes, propagate one incoming-intensity derivative with each formal sweep.
Use the same quadrature, boundaries, source formula, and thin-cell expansion as the qualified field sensitivity component.
Return one mean derivative per cell and one escaped-flux derivative.
The component arrays therefore grow linearly with cell count.
This storage count is not a measured full-solver memory result.

Compare the directional result with the full field derivative matrix multiplied by the same direction.
Use nonuniform 8- and 32-cell cases at depth scales 1e-8, 1, and 1e5, quadrature 16/64.
Require absolute differences <=2e-12 for derivatives and <=2e-14 for nominal fields.
Also compare independent central field perturbations at step 2.5e-5 with absolute error <=2e-9.
Check zero direction, mismatched arrays, nonfinite derivatives, and invalid physical inputs.
Retain failures without changing these criteria.
Do not edit the active finer campaign's ten frozen sources or executable.

A future coupled directional residual, iterative linear solve, preconditioner, and solution comparison remain necessary.
No full-solver speed, memory, convergence, or physical-validation claim follows from this component alone.

## Component result

`rustc --edition=2021 --test scientific/electron-applicability/slab_directional.rs -o /tmp/slab-directional-tests`
and `/tmp/slab-directional-tests` pass all 31 tests.
Two new tests cover directional comparison, zero direction, and invalid input rejection.
The other tests retain the underlying full-sensitivity, direct-field, mesh, and quadrature controls.
All six declared nonuniform cases pass nominal, full-matrix-direction, and central-perturbation limits.
No criterion changes were necessary.

The component propagates a single incoming-intensity derivative in each sweep.
It returns two cell-length arrays and two boundary scalars.
It avoids storing the full cell-by-parameter field derivative matrix.
This preserves the existing field equations and thin-cell expansion.
It provides a focused prerequisite for lower-memory iterative methods without changing the running solver.
The full coupled Newton Jacobian and linear solve remain dense.
Their replacement needs separate correctness, convergence, memory, and timing evidence.

Both TypeScript typechecks, build, site check, and diff checks pass.
The build retains its existing large-chunk warning.
This component has no browser, saved-data, collision-data, or app-admission change.
