# S-02: Isolated air scattering coverage candidate

The retained slab control reproduces the original material arrays exactly.
Its 24 failed air rows have positive track-length scattering estimates and zero sampled outgoing scattering scores.
Equal-group slab generation at the same budget also leaves 24 air rows incomplete.

Test the installed infinite-medium geometry for air alone, with 2000 histories per batch and 30 batches.
Keep seed 1, one thread, CASMO-70 groups, original air composition, temperature, cross-section index, and tally definitions.
Use the same equal-group source energy mixture as the alternate slab case.
Use the native infinite-medium source point and 100000 cm reflective prism, infinite in z.
Retain the inactive setting 10 and report the fixed-source realization count.
Limit native execution to 180 seconds.
Retain XML, statepoint, summary, log, data identities, and generated library.

Require completed transport and the existing 1e-8 removal-bookkeeping limit for every air group.
If air passes, export a candidate composite using this entire air dataset and the six unchanged original datasets.
Verify the six retained datasets and all energy boundaries exactly.
Do not fill individual rows or extrapolate scattering distributions.
Keep the original library unchanged.

This changes the cross-section generation environment and therefore its spectral weighting.
It does not establish self-shielding accuracy, cross-section precision, forward convergence, or physical benchmark agreement.
Passing bookkeeping alone does not permit app integration or a default library change.
