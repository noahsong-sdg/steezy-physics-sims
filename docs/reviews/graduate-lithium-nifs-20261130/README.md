# NIFS lithium excitation acquisition

Date: 30 November 2026. Decision: numerical candidates acquired; physical admission remains open.

## Acquired evidence

The [NIFS AMDIS excitation search](https://dbshino.nifs.ac.jp/nifsdb/amdis_exc/top)
returns 95 titles for neutral lithium cross sections with theoretical, experimental, and evaluated records selected.
Selecting the two ground-state configuration groups returns 29 records.
The numerical display supplies 955 points with electron energy in eV and cross section in cm².
The [inventory](inventory.json) records state labels, citations, counts, ranges, and numerical flags.
The [acquisition record](acquisition.json) identifies the query and privately retained files.

Eight ground-state excitation records cite Schweinzer et al., 1999.
They cover transitions to 2p, 3s, 3p, 3d, 4s, 4p, 4d, and 4f.
Each reaches 10000 eV.
The resonance record starts at 2.054 eV, above its listed 1.847 eV transition energy.
Do not assume that the unsampled threshold interval contributes zero.
These are tabulated cross-section candidates, not the missing original fit coefficients.

The other records include older sources and several possible experimental comparisons.
Their method labels and uncertainty provenance require individual review before classification or use.
Two records, 10068 and 10067, have energy rows that are not strictly increasing.
The inventory preserves their order and flags them.
It does not silently sort, merge, or discard points.

## Acquisition correction

An initial abbreviated form submission produced a server exception and a zero-title message.
It omitted fields present in the public form.
Submitting the complete form with its supplied defaults returned the records.
Thus, the first response did not establish that lithium data were absent.
The retained acquisition script follows the normal form actions and session tokens.
No registration, external message, or access-control bypass was used.

## Claim limits and next checks

The display states that missing error bars appear as zeros.
Zero error columns therefore do not establish zero uncertainty.
Redistribution terms remain unverified; raw pages and numerical values stay private.
No app asset or production collision table changes.

Next, check each source's process definition, target state, normalization, method, and uncertainty.
Compare overlap with retained cross sections before selecting or joining sources.
Assess threshold gaps and energy-grid refinement before Maxwellian rate integration.
These excitation records do not supply the missing elastic momentum-transfer data or complete reacting collision set.
Keep the 8000 K rate discrepancy, physical discharge closure, and app admission open.

## Verification

All 29 numerical records have the declared point count and finite nonnegative entries.
A separate HTML table parser reproduces all 955 numerical rows exactly.
Three synthetic tests check metadata and values, stale units and missing rows, and nonmonotone and duplicate records.
All three tests pass.
The private manifest identifies raw pages, parsed data, and acquisition and checking code.
Both repository typechecks, the build, site check, and diff checks pass.
The build retains its existing large-chunk warning.
The checks overlap the separate paired benchmark, whose uncontrolled-load limitation remains explicit.

The [five-channel overlap inventory](OVERLAP-RESULTS.md) now compares 82 retained CCC energies with the selected NIFS records.
Six lower-energy nodes remain outside the shared ranges.
Both interpolation methods and source ratios stay private; the sources remain separate.
No physical agreement or rate-integration acceptance follows from this inventory.

The [all-state acquisition](ALL-STATES-INVENTORY.md) now covers all 95 record blocks and 7377 points.
One source record contains two negative cross sections.
Its rejection remains explicit; 94 format-valid records do not qualify the complete set.

The [shared-window rate study](WINDOW-RATE-RESULTS.md) passes thirty numerical integration checks for the five overlapping channels.
Each source remains separate, and all source-dependent values remain private.
Missing threshold intervals and high-energy contributions remain unbounded; these are not complete excitation rates.

The [experimental source review](EXPERIMENTAL-SOURCES.md) identifies three retained resonance-excitation measurement records.
Method pages and reference links are archived; original uncertainty and normalization reviews remain open.
No experimental residual calculation or physical acceptance follows from this source inventory.

The later [experimental diagnostic comparison](EXPERIMENTAL-COMPARISON-RESULTS.md) retains all 73 measurement points and verifies 292 source-method decisions.
Unsupported points remain excluded without extrapolation; original uncertainty and observable qualification remain open.
