# S-02: Forward response with the balanced air candidate

## Question

Does replacing the incomplete air data resolve the retained detector response drift?
The candidate passes scattering bookkeeping, but its spectral applicability is not established.
This study is a controlled numerical diagnosis, not physical acceptance.

## Controlled runs

Use the candidate from the retained scattering-generation audit.
Verify its audit identity and all-material scattering balance before native execution.
Change only the cross-section library reference in the retained forward model.
The candidate changes the whole air dataset and preserves the six other material datasets and group boundaries exactly.
Keep geometry, physical source, tallies, mesh, ray distances, and all other material definitions unchanged.

Use PRNG sampling, estimator `naive`, 5000 rays per batch, 400 batches, and 100 inactive batches.
Use seeds 2601 and 2602, one thread, and sequential runs.
Use the same installed native executable and record resident memory and elapsed time.
Limit each run to 300 seconds.
Retain active statepoints for every batch 101 through 400.
Do not overwrite the original-library controls or candidate-generation results.

## Analysis and acceptance screens

Preserve signed iteration increments without clipping.
Require no negative detector/group increments for the separate positivity screen.
Compare response blocks 201–300 and 301–400 for all twenty detector/foil targets against the existing 10% limit.
Compare final blocks between seeds against the same limit, with seed 2602 as denominator.
These direct comparisons are screens, not confidence intervals.
Compare candidate and original-library final responses separately; library differences are not a convergence test.

Verify the single XML-reference change, native completion, input identities, group ordering, and cumulative reconstruction.
Independently recompute block responses and every screen decision.
Do not infer physical agreement or a general library preference from two seeds.
If a screen fails, keep normalized-source CE work closed.
Even a passing screen cannot close spectral weighting, data uncertainty, ray/group/mesh resolution, adjoint, or physical benchmark requirements.
Keep app integration closed.
