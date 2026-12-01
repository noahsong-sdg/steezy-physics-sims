# S-02: Energy-response and capture precision closure

Keep all earlier failed campaigns unchanged.
The retained constant-in-group fold is not the final rate estimator.

## Energy-response control

Use the actual target cells, source, materials, and cylindrical volumes for both backings.
Build capture and (n,2n) macroscopic response functions from the exact neutron evaluations and atom densities.
Use all evaluated interpolation knots. Require linear reconstructed cross sections.
Score flux times each energy response during continuous-energy transport.
Compare with native direct reaction scores in the same histories.
Require each difference below 5% plus five summed standard errors.
Also report the raw relative difference; compatibility is not a 5% precision claim.
The energy-response path has no constant-in-group flux approximation.
It covers only the specified initial-material reaction totals.

## Sampling and checks

Keep the physical isotropic source and its twelve weighted angular intervals.
For a declared variance-reduction pilot, use depth 16, seed 303, 40 batches, and 5000 particles per batch.
For neutrons below 1 MeV, use weight-window lower/upper values 0.02/0.1 throughout the assembly.
For higher energies use 1e-10/1e10, to leave primary weights unchanged.
Use survival ratio 3, maximum split 8, and maximum lower-bound ratio 1e8.
The windows alter sampling weights, not physical cross sections or reaction probabilities.
Check runtime, memory, local error, and the native/response comparisons before the full campaign.
Retain a failed pilot. Do not change its criteria.

The full campaign uses independent seeds 303 and 404, depths 16 and 32, and both backings.
Start with 40 batches and 50000 particles per batch.
If precision fails, retain that stage before a declared extension to 200000 particles per batch.
Require each local total-flux relative standard error below 5%.
Require each local positive absorption, capture, and (n,2n) response error below 10%.
A sampled zero response remains unresolved.
Map fine depth regions to coarse regions by volume, summing errors conservatively.
Use 5% plus five combined standard errors for independent-seed and mapped-mesh comparisons.
Do not describe these tolerances as confidence intervals or strict continuum-error bounds.

New analogue controls use depth 16, seeds 303 and 404, and the same initial full-campaign particle count.
Compare with the matching weighted results using 5% plus five summed standard errors.
Retain any failed control and repeat at the declared extension count when needed.
Old failures stay historical failures, even when a later control passes.

## Physical limits

No sampling result supplies missing measurements or resolves conflicting evaluated nuclear data.
Complete daughter paths, intrinsic activity, irradiation histories, and delayed-energy deposition remain separate requirements.
Keep physical qualification and app admission false.
