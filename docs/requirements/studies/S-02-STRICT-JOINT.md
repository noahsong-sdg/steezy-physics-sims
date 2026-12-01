# Strict target input-sweep refinement

Declare before execution on 30 November 2026.
Retain the 18 admitted primary-heat cases and eight flow exclusions from the joint operating study.
Use the same delivered source, consistent interface split, fixed film/backing depth grid, physical coefficients, and retained source times.
Refine each case at (radial cells, coolant cells, maximum step) = (128,64,0.000390625 s) and (256,128,0.0001953125 s).
This is a joint radial/coolant/time comparison; it does not independently isolate those errors.
The existing baseline depth and independent source controls remain separate evidence.

Require the maximum full-history peak difference below the unchanged 0.05 K final temperature criterion.
Require energy residual below 1e-5 times max(1 J, deposited energy) at every level.
Retain all exclusions, failures, inputs, source/code identities, and numerical-backend provenance.
Do not overwrite a campaign or replace the earlier 2 K evidence.
A failed case keeps final acceptance open; continue the other cases without changing thresholds.
No new nuclear field, material law, source feedback, structural, or operating-limit admission follows.
Run sequentially with one BLAS/OpenMP thread to limit memory.
