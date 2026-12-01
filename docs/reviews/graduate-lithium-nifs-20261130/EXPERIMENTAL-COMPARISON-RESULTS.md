# Resonance-excitation diagnostic comparison result

Date: 30 November 2026. Decision: numerical diagnostic verification passes; physical acceptance remains open.

The comparison follows the [declared protocol](EXPERIMENTAL-COMPARISON-PROTOCOL.md).
The [summary](experimental-comparison-summary.json) retains all 73 original measurement points through source-specific coverage counts.
The private result contains 292 source-method decisions, including every unsupported point.
The primary and secondary interpolation methods have the same coverage.

| Experimental record | Theory source | Compared points per method | Excluded points per method | Available supplied intervals per method |
| --- | --- | --- | --- | --- |
| 9821 | CCC | 10 | 12 | 0 |
| 9821 | NIFS Schweinzer | 22 | 0 | 0 |
| 59923 | CCC | 1 | 5 | 1 |
| 59923 | NIFS Schweinzer | 6 | 0 | 6 |
| 9023 | CCC | 31 | 14 | 0 |
| 9023 | NIFS Schweinzer | 42 | 3 | 0 |

There are 224 supported interpolation decisions and 68 exclusions across both methods.
The excluded points remain recorded; neither source is extrapolated.
No normalization is fitted and no beam-energy response is assumed.
Source-dependent predictions, residuals, ratios, and interval-membership results remain private.

The separate verifier recomputes interpolation from each enclosing source segment.
It verifies all 73 original point identities, all 292 decisions, supplied-interval assessments, source identities, and public coverage counts.
It checks both interpolants separately and preserves absent-error and unsupported-point states.
The complete private result, code, tests, helper, and protocol manifest also passes direct hash verification.

Three tests pass.
They cover exact nodes, interpolation, asymmetric error intervals, inclusive endpoints, missing errors, zero measurements, unsupported energies, and invalid inputs.
They also reject stale persisted counts and false physical admission before artifact access.

This is a diagnostic comparison, not an experimental acceptance test.
The [source review](EXPERIMENTAL-SOURCES.md) retains unresolved normalization, cascade, energy-resolution, and uncertainty definitions.
Absence of supplied error bars does not mean zero measurement uncertainty.
Interval membership cannot establish a confidence level or independent physical validation.
These measurements are not established held-out observations for the assessed theoretical source.
Complete collision-set admission, discharge validation, and app integration remain open.

Both repository typechecks, build, site check, and diff checks pass.
The existing bundle-size warning remains.
The separate spatial campaign continues with its fixed scientific sources.
