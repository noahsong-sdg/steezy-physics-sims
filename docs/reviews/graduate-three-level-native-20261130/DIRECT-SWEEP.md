# Direct formal sweep: component preparation

30 November 2026. Component checks pass; coupled integration remains open.

The active mesh campaign is unchanged. Its optical-depth-1000, theta-1,
q-0.001 case changes escaped power by approximately 2.32% between 16 and
32 cells. The declared limit is 0.1%. Passing rate and energy balances do not
remove this spatial error. The complete campaign must retain all failures.

## Cost diagnosis

`Model::solve` computes a central finite-difference Jacobian for two unknowns
per cell. Each residual calls `Model::evaluate`, which constructs three full
transport matrices through `transfer::operator` and immediately multiplies
each matrix by one source vector. At fixed quadrature order, matrix assembly
requires quadratic cell work. Repeating it for each Jacobian column introduces
cubic transport work per Newton iteration, before the dense linear solve.
This is a code-path cost analysis, not a measured timing result.

In simple terms, the solver calculates the response to every possible source
when it needs only the response to the current source.

## Separate implementation

`scientific/electron-applicability/slab_direct.rs` propagates one scalar incident
intensity through each cell in both directions. It accumulates the cell-mean
field and outgoing boundary flux directly. It uses the same vacuum boundaries,
profile, quadrature, and small-depth expression as the retained matrix method.
At fixed quadrature this requires linear cell work and linear field storage.
It changes summation order, so bitwise agreement is not claimed.

This removes the demonstrated unnecessary matrix construction. It avoids a
new iterative linear solver or a change to the physical model. A future coupled
integration must still retain the dense method as a comparison and measure
correctness, elapsed time, and peak memory. It must repeat all applicable
coupled balance, independent-reference, and convergence checks before admission.
No speed or memory improvement has yet been measured. The dense Newton solve
and finite-difference Jacobian remain separate costs.

## Verification

`rustc --edition=2021 --test scientific/electron-applicability/slab_direct.rs
-o /tmp/slab-direct-tests` followed by `/tmp/slab-direct-tests`: 11 tests pass.
The new comparison checks 8/16/32 cells, depth scales 1e-8/1/1e5, nonuniform
sources and depths, each cell field, and total boundary flux against the matrix
method at absolute tolerance 2e-13. Invalid input checks include empty or
mismatched arrays, zero/NaN depth, and negative source. Inherited quadrature,
mesh, reflection, and linear controls also pass.

The first test build used an invalid nested Rust module path. Moving the
reference module to file scope corrected test discovery; no solver equation
or test tolerance changed.
