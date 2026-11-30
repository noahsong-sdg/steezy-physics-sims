# Excitation threshold-domain result

Date: 30 November 2026. Decision: all 36 in-domain sign checks pass; complete data admission remains open.

The audit follows the [declared threshold protocol](THRESHOLD-PROTOCOL.md).
The [summary](threshold-summary.json) records each threshold, domain count, and unsampled interval.
The [source inventory](threshold-source-inventory.json) identifies the acquired information and reference pages for record 232053.

Both negative cross sections in record 232053 occur below the source-reported excitation threshold.
Their electron energies are 1.0 and 1.155 eV; the threshold is 1.168 eV.
The information page confirms the Li I 3s-to-4f transition and cites Table I, Graph I-21 of Schweinzer et al.
The first at-or-above-threshold point has positive cross section.
The audit does not establish how the two negative source values were generated.

All 36 Schweinzer records have nonnegative finite cross sections at or above their reported thresholds.
This is a separate domain result.
The original full-record sign failure remains unchanged.
No source value is changed, clamped, deleted, or replaced with zero.

Excitation-energy conservation defines the domain boundary.
This boundary is not a tuned numerical tolerance.
In simple terms, an incident electron needs sufficient energy to excite the stated transition.
The source still lacks samples between some thresholds and first in-domain nodes.
Those intervals can affect a rate integral and cannot receive an assumed zero contribution.
Source accuracy and threshold conventions also require physical review.

All 36 domain decisions and unsampled intervals pass a separate direct-loop recomputation.
Three tests pass for sign separation, equality at threshold, missing intervals, and invalid inputs.
The raw source pages, protocol, and checking code remain archived.
No corrected collision table, complete rate, or app integration is produced.

Both repository typechecks, the build, site check, and diff checks pass.
The existing large-chunk warning remains.
These checks overlap the separate paired benchmark; its uncontrolled-load limitation remains explicit.
