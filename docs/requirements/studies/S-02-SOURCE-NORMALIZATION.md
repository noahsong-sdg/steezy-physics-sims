# S-02: Per-iteration source normalization diagnostic

## Purpose and controlled replay

Measure the source normalization factor and source-region volume during the retained 80-batch forward solve.
The existing spectra do not distinguish direct output scaling from changes in the underlying flux shape.
Add read-only native diagnostics in `random_ray_tally` after computation of the normalization factor.
For each region with an external source, report batch, normalization factor, region index, fractional volume, and hit count.
Keep the installed runtime unchanged and restore native source after building a separate diagnostic binary.
Preserve native revision, patch, build log, executable/library identities, and source hashes.

Replay the retained 10000-ray, 80-batch, 10-inactive, seed-2601 forward model with one thread.
Change only statepoint output requests to include every active batch, 11 through 80.
Retain physical source, geometry, materials, group tally, mesh, transport settings, and MPI provider.
Set a 120-second native limit.
Require native exit zero and exact cumulative tally sum equality at the four retained statepoints.
Require unique diagnostic records for each active batch and external-source region.
Require finite positive normalization and volume, and nonnegative integer hits.
Do not infer independent statistical precision from iteration variation.

## Analysis

Recover individual iteration spectra from successive cumulative tally sums and realization counts.
Remove only the directly applied normalization factor from each iteration spectrum for a separate diagnostic.
Do not interpret that operation as removal of source-history effects from the transport solution.
Compare normalized and directly unscaled block responses for batches 41–60 and 61–80.
Keep the existing 10% response screen unchanged.
Report the normalization range, source-volume range, and source-region identity.
Verify the scale-removal arithmetic and reject missing, duplicated, malformed, or nonfinite diagnostic rows.
No physical benchmark validation or app admission follows from this replay.

## Retained negative-score failure and signed diagnostic

The replay matches the four original statepoint sums but fails the nonnegative per-iteration spectrum check.
Two highest-energy increments are negative and exceed ordinary subtraction roundoff.
Keep the original campaign status failed and retain all signed values.
Do not clamp, discard, or admit those increments.
A separate signed diagnostic may divide finite signed scores by the positive observed normalization factor.
This operation is for causal diagnosis only and cannot pass the original nonnegative-spectrum requirement.
Retain the negative score locations, magnitudes, and factor ranges with the diagnostic results.
Keep physical, precision, and app gates unchanged.
