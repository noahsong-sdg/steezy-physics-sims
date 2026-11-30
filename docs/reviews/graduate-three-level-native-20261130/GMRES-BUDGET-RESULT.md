# GMRES iteration-budget result

The [declared experiment](GMRES-BUDGET-PROTOCOL.md) completes the exact failed input with status zero.
All existing nonlinear residual, normalization, population-boundary, and energy checks pass.
The [summary](gmres-budget-summary.json) records diagnostics and the complete restart trace.

## Cause and candidate change

The original preconditioned solve stops after 256 linear iterations.
Its second Newton step needs 284 iterations at the unchanged relative tolerance 1e-10.
The candidate changes only the preconditioned maximum from 256 to 512.
Restart length, preconditioner, arithmetic, physical model, nonlinear checks, and boundaries remain unchanged.
All trace entries through the original failure reproduce the diagnostic replay exactly, apart from the recorded maximum.
The three linear solves finish after 160, 284, and 221 iterations.
The nonlinear solve completes after three Newton steps with residual 5.1836946849631085e-15.

The original budget stops a solve that can satisfy the original tolerance with more work.
The candidate gives that solve more iterations and preserves the accuracy requirement.
This is a small candidate change with direct evidence from the failed input.
A larger restart basis or a new preconditioner is not yet required by this result.
This experiment does not establish the fastest method or exclude benefits from later conditioning work.

## Verification

All thirteen source identities, executable identity, protocol identity, and exact input pass checks.
Source comparison confirms one changed call argument against the trace-only diagnostic candidate.
All three terminal linear residuals meet 1e-10.
The first solve and the second solve through iteration 256 match the previous trace exactly.
The 2048-by-7 output is finite; physical cell widths are positive and sum to one.
Each population is nonnegative and each cell population sum meets 1e-12.
The independent collision/escape and radiation/escape ratios meet the existing energy criterion.
The raw manifest retains sources, build outputs, input, trace, output, and start record.
Elapsed time is 565.91 seconds; peak RSS is 5,193,728 bytes.
Concurrent machine work prevents a controlled performance comparison.

## Remaining work

Keep the production solver unchanged until complete retained-input qualification passes.
The candidate must also pass a regression check for this exact failure.
Spatial and final-grid quadrature checks remain necessary for the unresolved path.
The separate local population convergence failure remains open.
The original failed campaign and trace remain retained.
Physical validation and app radiation-loss admission remain closed.
