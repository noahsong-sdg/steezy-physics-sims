# Radiation sensitivity component

Date: 2026-11-30

## Problem and execution path

`Model::solve` forms a central-difference Jacobian with two residual evaluations per unknown.
Each cell has two unknowns. Each residual evaluation calculates three radiation fields.
Thus, one Jacobian requires 4N residual evaluations for N cells.
Each field repeats angular and frequency quadrature and local exponential calculations.
In simple terms, the solver repeats much of the same radiation work for each small parameter change.
This cost limits further spatial refinement.

## Component change

`scientific/electron-applicability/slab_tangent.rs` calculates a field and its local parameter derivatives in one sweep.
A derivative gives the change in an output for a small input change.
Each cell supplies depth and source derivatives for its two local parameters.
The component retains both sweep directions, vacuum boundaries, frequency profile, and quadrature definitions.
It does not change the active population solver or its convergence criteria.

For one cell, let d be the ray optical depth, S the source, and I the incoming intensity.
Define a = exp(-d), t = 1-a, and L = 1-t/d.
The outgoing intensity is a I + t S.
The cell mean intensity is (1-L) I + L S.
For an input parameter z, the outgoing derivative is:

`a dI/dz + a(S-I) dd/dz + t dS/dz`.

The cell mean derivative is:

`(1-L) dI/dz + L'(S-I) dd/dz + L dS/dz`.

Here, L' = (t-d a)/d².
At small d, the component differentiates the existing polynomial expansion to avoid cancellation.

This approach retains the equations and avoids parameter perturbation when calculating field derivatives.
It is preferable to looser tolerances or reduced quadrature because those changes can reduce numerical accuracy.
It still stores a dense N by 2N derivative matrix.
It does not establish lower full-solver memory use or a measured speed gain.

## Checks

Command:

```sh
/Users/noahs/.cargo/bin/rustc --edition=2021 --test scientific/electron-applicability/slab_tangent.rs -o /tmp/slab-tangent-tests
/tmp/slab-tangent-tests
```

Result: 16 tests pass.
Three new tests check sensitivities, zero derivatives, and invalid input rejection.
Thirteen inherited tests check the direct field, matrix comparison, mesh, and quadrature.
The sensitivity test uses eight nonuniform cells and depth scales 1e-8, 1, and 1e5.
Nominal means and escaped flux agree with the direct field within 2e-14 absolute error.
All parameter derivatives agree with central perturbations within 2e-9 absolute error at step 1e-4.
The perturbation calculation calls the separate direct-field implementation.
These bounds are component test tolerances, not physical uncertainty bounds.

The final repository gate also passes:

- `npm run typecheck`
- `npm run typecheck:infrastructure`
- `npm run build`
- `npm run check:site`
- `git diff --check`

The build retains its existing warning about chunks larger than 500 kB.

## Remaining work

Derive and test population-to-source and population-to-depth derivatives.
Include the residual normalization derivative when forming the coupled Jacobian.
Compare the coupled Jacobian with independent central perturbations.
Then compare coupled results, speed, and memory under a declared benchmark protocol.
Keep the active finer-mesh campaign sources unchanged until that campaign finishes.
This component does not establish physical radiation-loss validation or permit app integration.
