# Batch-384 upstream flux diagnosis

Replay candidate seed 2601 with unchanged inputs, arithmetic, and one thread.
Use native source regions 9519, 9521, and 10159 from the exact retained replay.
Observe their group-0 source-addition stages at batch 384.
Record every active segment in these regions at that batch.
Also record batch-384 segments with incoming group-0 flux or local source above 1e-5.
This threshold selects diagnostic output only; it does not change transport or acceptance.
Record ray identity, native region, position, direction, distance, incoming and
outgoing flux, angular-flux loss, local source, and active state.
Require exact equality of all 300 active cumulative detector tally arrays.
Match the final upstream fluxes to the old fluxes in the retained batch-385 source audit.
Check segment sums and iteration volume against the source-addition observations.
Do not infer convergence or permit app integration from this diagnosis.
Restore both native source files after building and preserve the installed executable.
