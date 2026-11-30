# S-02: Forward iteration blocks

## Question

Determine whether detector response estimates continue to change during a single forward solve.
The previous iteration comparison changes inactive and active iteration counts together.
Gold capture changes much more than the threshold responses, which rules out a common multiplicative change as the complete explanation.
Source inspection finds per-iteration source normalization in `random_ray_tally`.
No native normalization defect is established by that review.

## Controlled run

Use the retained forward-only geometry, materials, source, ray domain, source-region mesh, and CASMO-70 tally.
Use 10000 rays, 80 total batches, 10 inactive batches, seed 2601, and one thread.
Write statepoints at batches 20, 40, 60, and 80.
Limit native runtime to 120 seconds.
Require native exit zero and the expected cumulative tally realization counts 10, 30, 50, and 70.

Recover disjoint block means from differences in cumulative tally sums divided by differences in realization counts.
Blocks are batches 11–20, 21–40, 41–60, and 61–80.
Do not subtract cumulative means directly.
Require finite nonnegative group sums and block means.
Apply the same retained group-average foil responses to each block.
Require all detector/foil responses to change by at most 10% between the last two 20-iteration blocks.
The first shorter block is diagnostic only.
This is a source-iteration screen, not independent-sample precision or full spatial/angular convergence.
If it fails, retain the failure and keep normalized-source CE work closed.

## Arithmetic and evidence

Verify cumulative reconstruction from the block means and realization counts.
Test unequal block lengths, constant block flux, stale or decreasing counts, shape mismatches, and nonfinite or decreasing sums.
Retain input identities, native log hash, statepoint hashes, all block spectra, and per-response changes.
Do not change the earlier 10% budget, CE precision requirements, or app gates.
