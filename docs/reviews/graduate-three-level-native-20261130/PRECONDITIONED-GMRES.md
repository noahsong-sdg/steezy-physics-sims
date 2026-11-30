# Block-preconditioned Newton–GMRES protocol

Declared before solver integration on 30 November 2026.

Use the checked local population-balance blocks as a right preconditioner. Compute inverse actions with explicit 2-by-2 blocks. Reject singular blocks, nonfinite values, and vector-shape errors. Keep the complete directional Jacobian product in each GMRES call.

Select this method only with `--cfg newton_gmres --cfg block_preconditioner`. Keep the default, dense analytic, and unpreconditioned candidates available. Do not add a fallback. Keep restart size 32, maximum linear iterations 256, and relative linear tolerance 1e-10. Keep every nonlinear and exported balance criterion unchanged.

Run the combined component tests. For all sixteen eight-cell population states, compare preconditioned steps with dense steps. Require independent full-matrix relative residual at most 1e-10 and relative step error at most 1e-7. Include the inverse-block algebra and rejection controls.

Then replay all 244 retained inputs using the same input bytes and baseline outputs as the unpreconditioned replay. Require every exported balance check and the unchanged population 1e-6 and relative power 1e-5 comparison limits. Record source, executable, helper, baseline, and raw identities. Retain all failures. A separate paired benchmark remains necessary before further mesh selection.

## Implementation checks and active replay

All 112 candidate tests and all 23 default tests pass. The sixteen preconditioned linear comparisons pass. Maximum independent relative residual is 8.52252637681059e-11. Maximum relative dense-step difference is 6.8415861923884e-11. The [test summary](preconditioned-tests-summary.json) records source and executable identities.

The solver now obtains exact local blocks without constructing the dense matrix. It applies the inverse blocks to each trial vector. The complete directional operator still includes coupling between cells. This addresses the tested local-coupling difficulty while keeping linear and nonlinear acceptance limits unchanged.

The inverse action rejects singular blocks and invalid vectors. Two algebra tests verify independent blocks and rejection behavior. There is no dense fallback. The unpreconditioned path remains available through its original build flag.

The [start record](preconditioned-start.json) identifies the separate 244-input replay. It is active; complete nonlinear qualification is not yet established. The earlier 218/244 unpreconditioned result remains failed.

Checks pass: `npm run typecheck`, `npm run typecheck:infrastructure`, `npm run build`, and `npm run check:site`. The existing large-chunk warning remains. Final diff checks pass. The candidate has unused dense-function and diagnostic-field warnings. No browser behavior changes.
