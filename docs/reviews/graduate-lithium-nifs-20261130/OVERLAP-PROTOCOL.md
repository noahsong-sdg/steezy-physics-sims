# Ground-state excitation overlap protocol

Declared before calculation on 30 November 2026.

Compare the retained CCC and NIFS Schweinzer records for 2p, 3s, 3p, 3d, and 4s excitation from Li I 2s.
Use NIFS record numbers 232033, 232034, 232035, 232036, and 232037, respectively.
Verify the original CCC response identities and exact parsed CSV values.
Verify the NIFS acquisition manifest, parsed-data identity, states, units, and strictly increasing energy grids.
Convert cm² to m² with a factor of 1e-4.

Use each native CCC energy that lies inside the NIFS energy range.
The primary interpolation is linear in energy and cross section.
Also calculate interpolation linear in log energy and cross section.
Keep each method's result and source ratio separately.
Do not extrapolate, merge sources, or choose a method after seeing agreement.
Report excluded native nodes and their reason.

This is a discrepancy inventory, not an agreement acceptance test.
No experimental uncertainty or probability distribution follows from the source differences.
The calculations have related theoretical provenance; do not label them independent physical validation.
Do not integrate rates or supply values in the unsampled threshold intervals.

Keep source values, ratios, and interpolation differences private.
Publish identities and comparison counts only.
Test raw-source and stale-CSV rejection before the source comparison.
Keep physical admission and app integration closed.
