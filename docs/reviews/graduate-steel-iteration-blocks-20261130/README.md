# Forward source-iteration block diagnosis

## Result

The forward detector response spectrum continues to change through batch 80.
None of twenty detector/foil responses passes the declared 10% final-block screen.
The largest relative difference is 371.243%, using the final block as denominator.
Keep normalized-source CE comparisons and app admission closed.

The native run uses 10000 rays per batch, 80 total batches, 10 inactive batches, seed 2601, and one thread.
It exits zero in 79.484 seconds with 274.1 MB peak resident memory, in decimal units.
Intermediate statepoints contain 10, 30, 50, and 70 cumulative realizations.
The first twenty batches reproduce the earlier 20-batch run's tally sums exactly.
Thus, changing the planned final batch does not change that early tally prefix in this replay.

## Trace and interpretation

The native `simulate` loop applies source updates, ray transport, source normalization, and tallying once per active iteration.
`random_ray_tally` applies its source normalization factor before it adds volume-integrated flux to the tally.
The separate final normalization of `scalar_flux_final` does not rescale these stored per-iteration tally sums.
This source review does not establish a native normalization defect.

The earlier comparison changed inactive and active iteration counts together.
Gold capture changed much more than threshold responses, so a common multiplicative factor cannot explain the full change.
The new [protocol](../../requirements/studies/S-02-ITERATION-BLOCKS.md) uses disjoint blocks from one solve to separate ongoing evolution from that schedule comparison.
This confirms unresolved iteration dependence in the response spectrum.
It does not identify a unique physical or numerical cause.
Random-ray batch correlation, source iteration, source/volume estimates, group treatment, and spatial sampling still require assessment.

Between blocks 41–60 and 61–80, gold capture responses rise by factors of 2.52–3.07.
Aluminium and niobium threshold responses fall to 21.2–34.6% of their preceding block values.
Nickel responses fall to 27.2–43.2%.
These are changes within the surrogate forward solve, not predictions of a time-dependent physical experiment.

## Arithmetic and root-cause fixes

A cumulative mean cannot be subtracted directly to obtain an unequal-length block mean.
The new helper subtracts cumulative tally sums and divides by the change in realization count.
In simple terms, it removes the earlier total before it computes the next block's average.
This preserves the tally's actual weights and avoids a second transport run for each block.
Analytic unequal-length and constant-flux controls pass.
Reconstruction of every retained cumulative sum also passes.

An unsigned decreasing count can wrap during subtraction and appear to increase.
The count validation now compares adjacent counts before subtraction.
A regression test rejects that stale-count case.
This enforces the actual requirement that cumulative realization counts increase.
It does not add a fallback or modify valid native counts.

The count-validation correction occurred after launch.
The [source update record](../../../output/graduate-steel-iteration-blocks-20261130/source-update.json) preserves the executed helper snapshot and its original hash.
The audit recomputes all retained block arrays with the corrected helper and verifies exact equality.
The native counts are signed integers and give identical results under both versions.

## Evidence and verification

- [Campaign arrays and refinement decisions](../../../output/graduate-steel-iteration-blocks-20261130/campaign.json)
- [Evidence audit](../../../output/graduate-steel-iteration-blocks-20261130/evidence-audit.json)
- [Audit script](../../../output/graduate-steel-iteration-blocks-20261130/audit-evidence.py)
- [Native launch script](../../../output/graduate-steel-iteration-blocks-20261130/run.py)

Large statepoints and native logs remain local with hashes.
The audit requires those local files and checks the earlier exact tally prefix.
Four block tests and four adjacent normalization tests pass.
`npm run typecheck`, `npm run typecheck:infrastructure`, `npm run build`, and `npm run check:site` pass.
The build retains its existing large-chunk warning.
No app code changes or new browser checks occur.

## Next test

Do not interpret the present normalization inputs as converged forward responses.
Separate source-iteration sensitivity from ray and source-volume sampling effects with a declared follow-up.
Use the retained intermediate spectra to choose monitored groups and responses.
Keep physical inputs and acceptance limits unchanged.
S-02.05 remains open.
