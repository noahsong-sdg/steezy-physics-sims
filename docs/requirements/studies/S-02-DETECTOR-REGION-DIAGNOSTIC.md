# S-02: Detector source-region eligibility diagnostic

## Question and controlled replay

Determine whether the retained full-energy FW-CADIS pilot removes detector adjoint sources through its small-region rule.
The reviewed native code sets a region's adjoint source to zero when mean ray intersections per batch are below 1.5.
The existing statepoint does not expose these region-level counts.
A global miss-rate statistic cannot establish detector-region eligibility.

Add read-only diagnostic output immediately before adjoint-source construction.
For each target tally task, report source-region index, group, tally ID, filter-bin index, hit count, batch count, small-region flag, forward flux, and flux-cutoff eligibility.
Retain the patch, original source hash, modified source hash, source revision, build logs, and binary/library hashes.
Do not change the small-region threshold, flux cutoff, source, geometry, materials, energy groups, random seed, or transport settings.
Do not install the diagnostic binary over the normal runtime.
Restore the native source after the diagnostic build and preserve its patch in this project.

Replay the XML files from `output/graduate-steel-full-energy-20261129` in a new directory.
Use one OpenMP thread, seed 2601, 5000 rays, 20 batches, and 10 inactive batches.
Use the retained multigroup library and original model/settings without editing them.
Limit this replay to 120 seconds.
Record each targeted detector bin separately; do not substitute global averages.

## Acceptance and interpretation

Require native exit zero and diagnostic rows for all five target detector bins.
Require unique source-region/group/tally/filter keys, finite nonnegative counts/fluxes, positive batch counts, and Boolean flags.
Check the small-region flag against the reported hit count divided by batch count and the 1.5 threshold.
Compare all diagnostic weight-window bounds and detector means with the retained uninstrumented pilot.
Require exact numerical array equality for this read-only same-input replay.
Do not require whole-file byte equality because HDF5 metadata can differ.
Reject missing, duplicate, malformed, or inconsistent diagnostic rows.

If all detector regions remain eligible, reject the small-region removal explanation for this replay.
If some are removed, quantify their detector/group coverage without declaring that this alone explains continuous-energy sampling failure.
If all are removed, report absence of the intended detector adjoint source under this replay.
A causal claim about improved detector precision still requires a controlled follow-up with unchanged physical inputs and precision criteria.
No continuous-energy benchmark validation or app admission follows from this diagnostic.

## Separately declared diagnostic-location follow-up

The first replay completed transport but failed MPI finalization on an unavailable local network interface.
Retain its exit status and logs without treating the run as accepted.
Its pre-adjoint diagnostic also shows zero batch/hit counters after `adjoint_reset`.
Source inspection confirms that reset clears hit counters but does not clear small-region flags.
Thus, a positive batch counter is inapplicable at that diagnostic location.

For the follow-up, also record the final forward-batch state before counters reset.
Label rows `forward` or `adjoint`.
Check the 1.5 hit threshold only against the final forward counters.
Require adjoint hit/batch counters to be zero and require retained small-region flags to match the forward flags.
Keep all five target bins, unique keys, numerical equality, physical inputs, and precision requirements unchanged.
Use the same `FI_PROVIDER=tcp` environment setting as the earlier successful baseline campaign.
This changes the MPI communication provider, not the transport model or random stream.
Retain both patches and native identities; restore source after each build.

## Forward mode diagnostic correction

The second replay exits zero but lacks forward rows.
The source selects `FORWARD_FOR_ADJOINT` for this pilot, rather than `FORWARD`.
Retain the incomplete diagnostic run.
Change only the diagnostic mode condition to `FORWARD_FOR_ADJOINT`.
Repeat the same inputs and acceptance criteria in a third directory.
