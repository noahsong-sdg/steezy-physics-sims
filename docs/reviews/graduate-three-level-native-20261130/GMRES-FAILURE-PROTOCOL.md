# GMRES failure diagnostic protocol

Declared before the diagnostic replay on 30 November 2026.

## Question and evidence

The extended spatial campaign fails at depth 1000, inverse temperature 5, and collision scale 0.001 with 2048 cells.
The right-preconditioned linear solve reaches 256 iterations with relative residual 6.718762874472657e-10.
The required tolerance remains 1e-10.
The execution path calls restarted GMRES with restart length 32 and recomputes the operator residual after each restart.
This explains rejection, but does not establish why convergence is slow.

## Diagnostic replay

Copy all thirteen qualified solver sources into a fresh private archive.
Add one diagnostic output after each computed restart residual norm.
Record vector size, iteration count, right-hand-side norm, relative residual, restart length, and maximum iterations.
Keep all arithmetic, tolerances, restart settings, physical inputs, and boundary conditions unchanged.
Build a separate executable and preserve its build command and source hashes.
Replay the exact archived failed input once.
Retain stdout, stderr, process status, elapsed time, and peak RSS.
Require the original failure status and residual to reproduce before interpreting the trace.
Do not use this diagnostic timing as a performance comparison.

## Interpretation and limits

A decreasing residual at the limit supports further iteration-budget assessment.
A flat residual requires conditioning and numerical-accuracy assessment.
Neither observation alone establishes the cause or justifies a production solver change.
A changed restart or iteration budget requires a separate declared comparison at the unchanged tolerance.
Any solver candidate must preserve the full retained qualification set before replacing the existing method.
The original failure remains in the acceptance record.
This diagnostic does not establish spatial convergence, physical validation, or app admission.
