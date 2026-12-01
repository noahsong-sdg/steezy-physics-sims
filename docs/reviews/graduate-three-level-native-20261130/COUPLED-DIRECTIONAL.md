# Coupled residual directional derivative

Declared before implementation on 30 November 2026.

The full analytic path propagates every local population-gap sensitivity through opacity, source, radiation rates, and normalized balance. A matrix-free solver needs that same chain applied to one direction. Omitting population derivatives or the denominator derivative gives the wrong linear system.

For direction z, compute population change from the normalized exponential weights. Propagate it through each line's opacity and source, then the directional formal field. For each solved level, differentiate incoming and outgoing rates, including the local populations. For residual `(I-O)/(I+O)`, use `2*(O*dI-I*dO)/(I+O)^2`.

Before any solver integration, test all sixteen combinations of depth 0.01, 1, 1000, 100000; inverse temperature 1 and 5; collision scale 0.001 and 0.1. Use eight cells, 16 angular nodes, 64 frequency nodes, the thin initial state plus `0.02*sin(i+1)`, and direction `sin(0.7*(i+0.5))`.

Require residual agreement with the existing evaluator within 1e-13, directional agreement with the full analytic Jacobian product within 2e-12, and independent fourth-order extrapolated central directional differences within 1e-9 for both steps 1e-4 and 5e-5. Include zero, mismatched, and nonfinite directions. Preserve failures and leave solver defaults unchanged.

## Result

All sixteen cases pass. Maximum difference from the full Jacobian product is 3.552713678800501e-15. Maximum difference from both declared extrapolated directional perturbation references is 1.0249845416865355e-10. Residual comparisons, zero directions, shape rejection, and nonfinite-direction rejection pass. All 72 tests in the combined candidate suite pass; all 23 default-suite tests pass.

The method stores only local population and rate changes and two residual vectors, rather than the full derivative matrix. This keeps derivative storage proportional to cell count. It is the direct next step for a matrix-free solve because it preserves the full coupled equation. Using only the field derivative would omit required terms; constructing the full matrix would retain quadratic storage.

The new module is selected only with `--cfg directional_jacobian`; it does not replace either existing Newton path. No fallback or solver selection has been added. A candidate build without tests succeeds and reports unused-method warnings because solver integration is intentionally still pending.

Evidence is in `/Users/noahs/Developer/plasma-private-data/three-level-directional-derivative-20261130`. Eleven archived source/log files and their manifest hashes were verified. The [summary](coupled-directional-summary.json) records source and test executable identities. The combined suite retains the earlier full-Jacobian central-reference diagnostic failures; its separately declared extrapolated checks pass. No earlier failed evidence is reclassified.

Checks passed: Rust candidate suite (72 tests), Rust default suite (23 tests), candidate executable compilation, `npm run typecheck`, `npm run typecheck:infrastructure`, `npm run build`, and `npm run check:site`. The existing build chunk-size warning remains. Diff checks pass. No browser change was made.

Next is a separately declared iterative linear-solver check, followed by nonlinear replay and bounded performance measurements. This derivative test does not qualify linear convergence, nonlinear convergence, further spatial refinement, real discharge physics, or app integration.
