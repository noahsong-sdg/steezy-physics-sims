# Direct-node excitation comparison result

Date: 30 November 2026. Decision: both bounded method screens pass.

The calculation follows the [direct-node protocol](DIRECT-RATE-PROTOCOL.md).
At 20000 K and 50000 K, the local Li I 2s to 2p rate lies within a factor of two of the published R-matrix rate.
Both comparisons use exact source temperature nodes.
No interpolation or extrapolation enters these two checks.
The separate detailed-balance rate assembly agrees within the declared 1e-12 numerical tolerance at both nodes.

The [machine record](direct-rate-summary.json) retains source identities and individual decisions.
Private results contain local rates, comparison ratios, and conversion errors.
Their hash and both public decisions pass recomputation.
Source, test, and protocol copies accompany those results.

The [8000 K primary failure](RESONANCE-RATE-RESULTS.md) remains unchanged.
The direct-node results support bounded excitation-method agreement at two other temperatures.
They do not determine the cause of that earlier discrepancy.
A direct 8000 K source value or qualified cross-section integration remains necessary to separate interpolation from source differences.

Three tests pass: exact-node selection, missing or duplicate node rejection, and stale-source rejection.
No production solver, source table, app result, or acceptance limit changes.
Complete collision coverage, experimental validation, discharge closure, and app admission remain open.

Both repository typechecks, the build, site check, and diff checks pass.
The build retains the existing large-chunk warning.
These checks overlap the separately running paired benchmark, whose machine-load limitation remains explicit.
