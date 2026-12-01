# Resonance-excitation diagnostic comparison protocol

Declared on 30 November 2026 before calculating experimental residuals.

Use all 73 retained points from experimental records 9821, 59923, and 9023.
Compare separately with the retained CCC 2p table and NIFS Schweinzer record 232033.
Verify source identities against the original overlap and experimental-source inventories.
Verify the ground-state acquisition manifest, state definitions, units, and ordered energy grids.
Keep every experimental point, including points outside a theory table's support.
Do not merge experimental records or average their normalizations.

Evaluate each theoretical interpolant at each experimental energy inside its supplied energy range.
The primary method is linear in energy and cross section.
The secondary method is linear in log energy and cross section.
Do not extrapolate, change thresholds, fit normalization, or select a method after inspecting residuals.
Record exclusions separately for each source and record.

For each supported point, record the predicted cross section, signed difference, and theory-to-measurement ratio when the measurement is positive.
Retain zero cross sections with an unavailable ratio.
Convert cross sections and both supplied error columns from cm² to m².
When the positive and negative supplied errors are both nonzero, record whether the prediction lies inside the stated interval.
Use inclusive endpoints.
Otherwise mark interval assessment unavailable; do not interpret zero columns as zero uncertainty.
Do not interpret interval membership as a statistical confidence test.
Do not infer independent errors or construct a chi-squared likelihood without the original uncertainty definitions.

Retain all method-specific residuals and source-dependent values privately.
Publish source identities, comparison counts, exclusion counts, and numerical verification outcomes only.
No physical acceptance threshold is declared from these diagnostic residuals.

The comparison evaluates point-energy predictions, without beam-energy convolution.
The Leep normalization, cascade correction, and finite energy resolution remain explicit limitations.
Original observable definitions and uncertainty models remain subject to review.
Theoretical assessment may have used these measurements; do not label them held-out observations.
The earlier Aleksakhin measurements may share provenance with a later correction; do not assume independent replication.

Test exact interpolation nodes, unequal grids, supplied asymmetric intervals, inclusive boundaries, and absent-error handling.
Reject negative measured cross sections, negative errors, unordered theory energies, and invalid numerical inputs.
Check every original point identity and reproduce interpolation with a separate direct-segment calculation.
Keep experimental agreement, complete collision-set admission, and app integration unqualified.
