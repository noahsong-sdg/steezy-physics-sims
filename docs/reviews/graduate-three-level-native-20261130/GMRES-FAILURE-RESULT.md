# Exact GMRES failure replay

The diagnostic replay reproduces the original failure status and error text exactly.
The [protocol](GMRES-FAILURE-PROTOCOL.md) fixes the input, arithmetic, tolerance, and iteration settings.
The [summary](gmres-failure-summary.json) retains all fifteen restart records.

The first Newton linear solve meets relative tolerance 1e-10 after 160 iterations.
The second linear solve reaches 256 iterations with relative residual 6.718762874472657e-10.
Every recorded restart reduces the residual in both solves.
The final second-solve residual decreases from 1.4770919996448576e-8 at iteration 224.
This is evidence of continued reduction at the iteration limit, not a demonstrated numerical floor.
It supports an iteration-budget experiment; it does not prove that more iterations will complete the nonlinear solve.

The diagnostic source differs from the qualified solver by one stderr output statement.
All thirteen archived source hashes, executable identity, protocol identity, and exact failed input pass checks.
The error text matches the original failed run; stdout remains empty in both runs.
The trace contains the expected restart indices and fixed parameters.
A raw manifest preserves sources, build output, input, trace, and start record.
The diagnostic run takes 421.69 seconds and records peak RSS 5,144,576 bytes.
Concurrent machine work prevents a controlled timing comparison with the original run.

Keep the original solver and failed acceptance result unchanged.
Physical validation, spatial acceptance for this case, and app integration remain closed.
