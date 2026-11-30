# Local population-balance blocks

Declared before implementation on 30 November 2026.

The dense-block diagnostic passes four selected nonlinear cases. It still constructs the full matrix. Derive the same local 2-by-2 blocks using only local formal-field sensitivities.

Propagate both local gap derivatives through normalized populations, opacity, source, and radiative rates. Include local population changes in incoming and outgoing rates. Differentiate the residual denominator. Keep all off-cell derivatives in the complete directional operator; omit them only from the preconditioner.

Test 8 and 32 cells for all sixteen declared depth, inverse-temperature, and collision-scale combinations. Use the same perturbed thin states and 16/64 quadrature as the coupled directional study. Require nominal residual agreement within 1e-13 and every local block entry within 2e-12 of the full analytic Jacobian. At eight cells, compare each local residual derivative with fourth-order extrapolated central differences. Use both step pairs from 1e-4 and 5e-5. Require absolute difference at most 1e-9. Include invalid shape and nonfinite-state rejection.

Build in a separate source copy while the frozen replay remains active. Record every source identity. Do not integrate the preconditioner or claim nonlinear replay acceptance from these component tests.

## Result

All 32 declared states pass. The maximum local-block difference from the full Jacobian is 1.3322676295501878e-15. The maximum independent extrapolated perturbation difference is 5.872280439689348e-11. All 109 tests pass, including the two new block tests.

The implementation stores only per-cell populations, rates, local derivatives, and 2-by-2 blocks. It does not allocate the full Jacobian. The preconditioner can therefore use exact local blocks without quadratic matrix storage. Full-solver memory and timing still need measurement.

The test source copy adds only the declared module registration to the frozen main source. The other eleven archived source files match the corresponding workspace files. The main workspace source remains unchanged during the active replay. The new module is not yet connected to a production solver.

The [summary](local-blocks-summary.json) records all twelve test-source identities and the test executable identity. Archived source comparisons and the test log hash pass verification. Raw evidence is in `/Users/noahs/Developer/plasma-private-data/three-level-local-blocks-derivative-20261130`.

Next, register the module after verifying the frozen replay. Add a separate block-preconditioned candidate. Repeat the retained-input comparison before selecting it for further refinement. Physical qualification and app admission remain open.

Checks pass: `npm run typecheck`, `npm run typecheck:infrastructure`, `npm run build`, and `npm run check:site`. The existing large-chunk warning remains. Final diff checks pass. No browser change was made.
