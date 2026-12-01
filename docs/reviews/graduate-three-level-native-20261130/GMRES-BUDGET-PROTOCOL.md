# GMRES iteration-budget experiment

Declared before candidate calculation on 30 November 2026.

The [exact failure replay](GMRES-FAILURE-RESULT.md) shows residual reduction through iteration 256.
Test whether a maximum of 512 iterations completes the exact failed input at the unchanged relative tolerance 1e-10.
Keep restart length 32, preconditioner, nonlinear tolerances, line search, physical model, and mesh unchanged.
Use a fresh archived candidate and a separate executable.
Retain the same restart diagnostics to assess later linear solves.
Change only the preconditioned call maximum from 256 to 512.
Do not change the unpreconditioned call or introduce a fallback.

Require status zero and every existing residual, population, and energy check for a successful candidate solve.
Retain a nonzero status and all diagnostic records if the candidate fails.
Record exact input, sources, executable, stdout, stderr, time, and RSS.
Do not infer performance improvement from a single concurrent run.
A pass qualifies only this experiment, not a replacement solver or spatial acceptance.
Require the complete retained-input qualification before a production solver change.
Require final-grid quadrature and spatial checks before accepting the unresolved path.
Keep physical validation and app radiation-loss admission closed.
