# Ground-state excitation overlap result

Date: 30 November 2026. Decision: discrepancy inventory complete; no physical admission.

The comparison follows the [declared overlap protocol](OVERLAP-PROTOCOL.md).
The [machine record](overlap-summary.json) identifies the retained sources and individual counts.

| Final state | NIFS record | Compared native energies | Excluded native energies |
| --- | --- | --- | --- |
| 2p | 232033 | 22 | 2 |
| 3s | 232034 | 16 | 1 |
| 3p | 232035 | 15 | 1 |
| 3d | 232036 | 15 | 1 |
| 4s | 232037 | 14 | 1 |

All 82 comparisons lie within the shared source energy ranges.
Six lower-energy CCC nodes lie outside the NIFS ranges and remain excluded.
Private results retain both interpolation methods and their source ratios.
Neither source changes, and no combined table or Maxwellian rate is produced.

The original CCC responses reproduce their parsed CSV values exactly after the cm²-to-m² conversion.
NIFS raw artifacts match the acquisition manifest.
The selected state labels, source attribution, and energy ordering pass the declared checks.
The private result hash, 82 ratio pairs, six exclusions, and public counts pass recomputation.
Source and protocol copies accompany the private results.

Two synthetic tests pass for exact source conversion, changed raw-response rejection, and stale persisted CSV rejection.
This comparison has no declared physical agreement criterion.
Completion therefore means that the discrepancy record exists and its numerical provenance is checked.
It does not mean that the sources agree within an accepted accuracy budget.

The theories have related provenance and do not provide independent experimental validation.
The unsampled threshold intervals remain open.
Before rate integration, assess the source differences, threshold contributions, and interpolation resolution.
Keep the original 8000 K failure and the complete collision-set requirement open.

Both repository typechecks, the build, site check, and diff checks pass.
The existing large-chunk warning remains.
These checks overlap the separate paired benchmark; its uncontrolled-load limitation remains explicit.
