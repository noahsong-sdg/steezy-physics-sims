# S-02: Longer forward source-iteration and seed comparison

## Purpose

Test whether detector response drift remains after more source iterations with the per-iteration volume estimator.
The previous estimator comparison removes observed negative target increments but does not pass response resolution.
This study keeps physical inputs fixed and tests longer blocks under two independent random seeds.
The reduced ray count limits compute cost; ray-count convergence remains a separate requirement.

## Declared runs

Use 5000 rays per batch, 400 total batches, 100 inactive batches, and seeds 2601 and 2602.
Use one OpenMP thread, the installed native executable, `FI_PROVIDER=tcp`, and estimator `naive`.
Copy geometry, materials, source, tally, mesh, ray distances, and group data from the retained estimator study.
Write statepoints at every active batch, 101 through 400.
Run seeds sequentially to limit peak memory.
Limit each native run to 300 seconds.
Retain failed runs without changing their physical or numerical criteria.

## Analysis and acceptance screens

Require native exit zero and realization counts 1 through 300.
Recover every signed iteration increment without clipping.
Report positivity separately; require no negative detector/group increments for a positivity pass.
Compare response blocks 201–300 and 301–400 against the existing 10% limit for every detector/foil.
The block 101–200 is diagnostic only.
Compare final block 301–400 responses between the two seeds using the second seed as denominator and the same 10% limit.
This direct seed agreement is a reproducibility screen, not an uncertainty confidence interval.
Do not treat source-iteration batches as independent CE histories.
Keep all detector/foil responses, including a target with no corresponding measurement, in the importance resolution screen.
The eventual CE measurement comparison still has nineteen observed responses.

Verify statepoint identities, cumulative reconstruction, group ordering, unchanged physical inputs, and recomputed decisions.
Require finite positive block response denominators before interpreting relative differences.
If any screen fails, keep normalized-source CE work closed.
Passing these screens alone does not close ray-count, group, mesh, adjoint, physical benchmark, or app requirements.
