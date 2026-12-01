# S-02: Current-geometry inventory and delayed-heating study

Preserve all previous source, response, and inventory results.
The old inventory geometry does not establish current-target activation.
Use the existing full transmutation solver and evaluated library.
Do not rewrite the solver or treat missing evaluations as zero.

## Current source and precise proposal control

Use the same current target cells, radii, source rate, materials, and neutron data.
Use depth 16, with separate beam-footprint and annular regions.
Use new independent seeds 707 and 808 for each backing.
Replace the original twelve source-angle intervals with fourteen independently declared intervals.
Use boundaries 0, plus and minus 0.000002, 0.00002, 0.0002, 0.002, 0.02, 0.2, and 1.
Keep isotropic physical strengths, unit-corrected uniform proposal sampling, and the existing bounded weight windows.
Check every source field, strength, and first two angular moments independently.

Run a 20000-history pilot per backing before production: 40 batches of 500 particles, seed 909.
Require a clean native exit, exact geometry/material identity, and sampled native memory below 1.2 GiB.
Production uses 160 batches of 10000 particles per case.
Require local flux error below 5% and positive aggregate reaction error below 10%.
Keep the existing 5% plus five-standard-error compatibility tests against retained depth-16 window estimates and between new seeds.
These controls test proposal sensitivity. They do not replace noisy historical analogue results with invented precise results.
If production precision fails, preserve it before declaring another stage.

## Reaction rates and inventories

Score isotope-specific nonredundant MT reaction rates directly during transport.
Use the physical breakup mappings from the retained evaluated chain supplement.
Normalize native material reaction counts to reactions per parent atom per second.
Compare summed isotope capture and neutron-multiplication scores with the existing aggregate material tallies.
Use two nested neutron energy grids in the same histories for generated-product reaction rates.
Keep the within-group approximation visible for those secondary rates.
Do not infer an upper bound from an empty sampled energy group.

Construct initial atoms from actual nuclide densities and each cylindrical region volume.
Restrict D-T tritium consumption to the beam footprint and rebin the actual fusion-birth depth probabilities.
Include depletion, neutron reactions on generated products, radioactive daughters, and initial tritium activity.
Preserve natural-carbon versus isotope-library differences explicitly.
Use the existing nonnegative first-arrival bound for unsupported paths; keep its conditional 1e-9 criterion.
Vary uncertain ground/isomer branches and preserve the original evaluated production discrepancies.
A sensitivity envelope can resolve decision significance without identifying the physically correct branch data.

## Deposition and thermal checks

Separate emitted decay energy from deposited energy and escaping radiation.
Use the current geometry for decay-photon transport.
Include a conservative charged-emission deposition envelope until charged ranges are resolved.
Check source normalization and deposition-plus-escape energy balance.
Compare source resolution, neutron energy resolution, independent seeds, inventory time splitting, and thermal response separately.
Require the existing 0.005 K added-response refinement limit before a conditional thermal conclusion.
Keep physical qualification and live solver admission false without complete applicability evidence.

Published benchmark comparisons test their own materials, sources, and observables.
They do not become measurements of Marathon hardware.
Actual device validation and human assessment require evidence which software cannot supply.
