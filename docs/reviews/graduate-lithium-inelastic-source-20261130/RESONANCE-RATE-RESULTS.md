# Lithium resonance-rate comparison result

Date: 30 November 2026. Decision: primary consistency screen fails.

The calculation follows the [declared protocol](RESONANCE-RATE-PROTOCOL.md).
It compares the local Maxwellian excitation rate with Table 4 of the retained Osorio et al. paper.
The [machine record](resonance-rate-summary.json) gives source identities and decisions without exporting the restricted rate table.
Private results retain calculated rates, interpolated strengths, and all comparison errors.

| Interpolation | Earlier close-coupling consistency, 5% | Separate R-matrix comparison, factor two |
| --- | --- | --- |
| Log temperature, log strength; declared primary | fail | pass |
| Linear temperature, linear strength | fail | pass |
| Log temperature, linear strength | pass | pass |

The 8000 K target lies between the source's 5000 K and 10000 K nodes.
The interpolation choice changes the narrow consistency decision.
In simple terms, the coarse table does not fix the rate at the comparison temperature closely enough for this screen.
This observation does not prove that interpolation explains all disagreement.
State conventions, source construction, and underlying data differences still need assessment.

Keep the primary failure.
Do not select the passing alternative or relax the 5% criterion.
Acquire a direct 8000 K rate or integrate qualified energy-resolved data to separate interpolation from source differences.
The earlier close-coupling value shares source provenance; agreement would check consistency, not independent experimental accuracy.
The separate R-matrix comparison supplies bounded method evidence for one transition.
Its broad screen does not establish a precise error bound.

The calculation uses the existing two-state generator and absolute-rate conversion.
No production solver, source table, app result, or physical acceptance gate changes.
The interpolation checks cover exact nodes, a synthetic power law, and invalid or out-of-range data.
All three tests pass.
All eight existing population and absolute-conversion tests pass.
Complete collision coverage, non-Maxwellian kinetics, discharge closure, and app admission remain open.

## Verification

The private result hash and all three public screen decisions pass independent recomputation.
A stale paper identity is rejected before either output directory or summary creation.
Archived source and protocol copies accompany the private results.
Both repository typechecks, the build, site check, and diff checks pass.
The build retains its existing large-chunk warning.
These checks can overlap the separately running paired benchmark; its machine-load limitation remains explicit.
