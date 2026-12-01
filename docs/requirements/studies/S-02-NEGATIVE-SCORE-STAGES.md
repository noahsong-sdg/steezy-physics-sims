# S-02: Negative detector-score stage trace

## Question

Locate the first negative physical flux estimate for the retained cell-308 high-energy scores at batches 67 and 73.
A transport difference contribution may be signed before the flat source is added.
Do not classify that intermediate difference alone as a negative physical flux.

## Controlled replay

Use the retained 80-batch forward model without input changes.
Record the two source regions mapped to detector filter bin 69 at the two affected batches.
Immediately after flat-source addition, record the original transport difference, source, total cross section, selected volume, resulting flux, diagonal scattering cross section, old flux, stabilization coefficient, and stabilization flag.
Record the final scalar flux, physical tally volume, normalization, and per-region flux score during tallying.
Use read-only native instrumentation with the installed runtime unchanged.
Restore native source after building the separate diagnostic executable.
Keep one thread, seed 2601, 10000 rays, 80 batches, 10 inactive batches, and the 120-second native limit.

## Required evidence

Require exit zero and exact equality of all four retained cumulative tally sums.
Require unique, finite paired source-addition and final-score records for both target regions at each affected batch.
Verify the source-addition formula delta/(sigma_t*volume)+source from the observed fields.
Verify the final flux against the native stabilization formula when its diagonal-scattering branch applies.
Otherwise, require unchanged flux between source addition and tallying.
Verify each final score as flux times tally volume times source normalization.
Require summed region scores to match the corresponding retained signed statepoint increment.
Use relative arithmetic tolerance 1e-12 with absolute tolerance 1e-24 for scalar flux/score comparisons.
Reject missing, duplicate, nonfinite, or inconsistent records.
These checks locate a numerical stage; they do not accept negative physical estimates or establish a unique remedy.
Keep forward convergence, CE precision, physical benchmark, and app gates unchanged.

Record the source-addition branch for each region, including iterations without a ray hit.
Apply the division formula only to hit regions; verify the native old/source/untouched branch otherwise.

## Console record decoding

The native console writer wraps messages after 80 content characters, including inside numbers.
The first parser rejects these split records after successful native transport.
Retain that failed analysis status and re-analyze the same log without another transport run.
Reconstruct only fixed-width continuations and reject truncated or unrelated lines.
The native source field uses float32 storage and round-trip float formatting.
Decode its printed decimal through float32 before widening it for the formula check.
Keep the declared arithmetic tolerances unchanged.
