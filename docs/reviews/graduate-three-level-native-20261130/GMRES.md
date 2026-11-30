# Iterative linear-solver protocol

Declared before implementation on 30 November 2026.

GMRES is an iterative method for a linear system without a symmetry requirement. It uses operator products and an orthogonal vector basis. Restarting limits the retained basis size. See [the Netlib method description](https://netlib.org/linalg/html_templates/node29.html).

Use restarted GMRES with two modified Gram-Schmidt passes and Givens rotations. Start from zero. Recompute the actual residual before accepting a result. Do not use a small projected residual alone as acceptance evidence. Return an error after failed convergence, operator failure, or unresolved breakdown. Do not add a dense fallback.

First test identity, a known nonsymmetric system, restart behavior, zero right-hand side, inconsistent singular systems, iteration exhaustion, and invalid operator results.

Then use the sixteen population states from [the directional protocol](COUPLED-DIRECTIONAL.md). Solve `J*x=-R` using only complete directional products. Set restart size to sixteen, maximum iterations to 64, and relative residual tolerance to 1e-10. Recompute `J*x+R` with the full analytic matrix. Require its Euclidean norm divided by `norm(R)` at most 1e-10. Compare the step with the dense solve. Require relative step difference at most 1e-7. Report step disagreement separately from residual failure.

Keep solver defaults unchanged. This test does not qualify nonlinear convergence, large-grid performance, or physical applicability.

## Result

All sixteen declared linear solves pass. The maximum independently recomputed relative residual is 9.550957185978209e-11. The maximum relative difference from the dense step is 2.384636933351512e-10. The solves require eight to fifteen iterations.

The standalone solver suite passes three tests. The combined population suite passes all 76 tests. Tests cover restart behavior, zero input, known solutions, singular inconsistency, iteration exhaustion, and operator errors. The implementation recomputes the actual residual after each restart or proposed convergence. It returns an error for unresolved breakdown. It has no dense fallback.

GMRES is suitable here because the Jacobian has no established symmetry. A conjugate-gradient method would require a property that this model does not establish. A fixed restart size bounds basis storage. Dense elimination remains available in the existing solver and supplies the independent comparison. This test does not establish that GMRES is faster.

The operator must be linear. Its zero-input value must be zero. The zero-right-hand-side test uses this contract. Each call fixes the physical model and population state throughout the linear solve.

Raw evidence is in `/Users/noahs/Developer/plasma-private-data/three-level-gmres-linear-20261130`. All eleven archived source/log files match their manifest hashes. The [summary](gmres-linear-summary.json) records every case, source identities, and test executable identity. The combined log preserves the earlier full-Jacobian central-reference diagnostics. Those historical failures do not become passes through this new study.

The default nonlinear solver is unchanged. Next, declare a separate opt-in Newton–GMRES test. Preserve the existing nonlinear residual, population domain, line search, energy checks, and failed evidence. Check retained inputs before any larger-grid campaign.

Checks pass: `npm run typecheck`, `npm run typecheck:infrastructure`, `npm run build`, and `npm run check:site`. The existing large-chunk build warning remains. Final staged diff checks pass. No browser behavior changes.
