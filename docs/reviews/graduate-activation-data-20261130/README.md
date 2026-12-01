# Activation production and applicability audit

**Date:** 30 November 2026, Pacific time.\
**Result:** Independent integration passes. Two original production-data sums fail the retained closure criterion.\
**Acceptance:** Complete delayed activation heat and target operating limits remain open.

## Problem and cause

The earlier steel activation study found inconsistent tungsten production rates.
The transport loss uses a total reaction cross section.
The inventory requires separate ground-state and metastable-state production.
These data must describe the same reaction account.
In simple terms, the total number of reactions and the number of stated products did not agree.

The execution path reads original ENDF MF3 totals and MF9 yields or MF10 production cross sections.
It integrates these functions over the retained 2,218 energy groups and folds them with all 32 sampled region spectra.
It also reads the processed HDF total cross sections.
The [declared protocol](../../requirements/studies/S-02-ACTIVATION-DATA-CLOSURE.md) keeps the original 0.1% production-closure criterion.
The [ENDF manual, Section 10.3.1](https://www.nndc.bnl.gov/endfdocs/ENDF-102-2023.pdf#page=213) defines the final-state production records and total (n,2n) record.

| Parent and reaction | Original production sum difference | Processed versus original total | Production closure |
| --- | ---: | ---: | --- |
| W180 (n,2n) | 0.0001355% | 2.03e-13 relative | Pass |
| W182 capture | 0.00005204% | 0.9358% | Pass |
| W184 (n,2n) | 0.261149% | 2.89e-10 relative | Fail |
| W184 capture | 0.00006534% | 0.5255% | Pass |
| W186 (n,2n) | 0.192983% | 9.84e-11 relative | Fail |

Each entry is the maximum relative difference across the retained spectra.
The capture comparison includes differences between the original MF3 representation and processed cross sections.
This audit does not establish a cause or accuracy verdict for those capture differences.
For the two failed (n,2n) sums, the processed and original totals agree closely.
Their production discrepancy therefore exists in the original evaluated data.
File conversion is not its cause.

## Independent calculation and fix

The existing integrator uses exact piecewise integration for the admitted interpolation.
The control uses two-point Gauss integration on the union of data knots and group boundaries.
It evaluates functions through a separate interpolation path.
This rule exactly integrates a linear cross section or the quadratic product of a linear yield and linear cross section, apart from floating-point error.
The maximum folded difference is 4.86e-9 relative, below the declared 1e-8 control limit.
All five channels pass.
Analytic threshold, linear, and quadratic controls also pass.

The fix is an explicit source-data and applicability audit.
The code does not change production data or normalize a failure into a pass.
This choice separates a numerical error from an input-data conflict with the least change to the inventory path.
Normalization can support a conditional sensitivity study; it cannot identify the physically correct evaluation.
A replacement library requires its own state mapping, transport consistency, and comparison checks.

## Material identity does not establish transfer

The old and current steel definitions have identical nuclide fractions, density, and temperature.
The Li7-H3 film definitions also match.
The small tungsten fraction belongs to the retained NIST-based steel composition.
It is not evidence of an accidental material substitution.

However, the old beam area is 0.01 m2 and the current delivered area is 0.0012701949817624137 m2.
Their source bins, beam definitions, radii, and geometry files differ.
The source rates are approximately 3.10038e10/s and 3.09808e10/s.
Similar total rates do not establish the same local spectrum or activation response.
The old inventory cannot directly establish shutdown heat for the current assembly.
This check covers steel applicability; it does not establish the current copper activation inventory.

## Evidence and limits

The retained result is [audit-v2.json](../../../output/graduate-activation-data-20261130/audit-v2.json).
It records original data, processed data, spectrum, source, geometry, material, protocol, and code hashes.
The earlier audit.json remains as a superseded development result; its code identity is not the final audit identity.
Three focused tests pass, including a changed material-fraction control.

The next physical result requires source-matched spectra for both backings, complete reachable production and decay paths, and a decay-energy deposition account.
Empty sampled energy groups are not upper bounds.
The reviewed tungsten channels do not establish completeness for other products or later descendants.
The old missing-path atom bound is not a shutdown-heat bound.
No physical validation or app admission follows from this audit.

Tutorial 7 now connects the rate derivation, data conflict, transfer limits, and assessment questions.
The evidence practice also distinguishes historical failed temperature checks from later refinement results.
The earlier wording used initial failures as if they were the current status because those strings were maintained separately from the campaign reports.
The revised wording keeps the failures as historical examples and requires review of the declared current comparison.
It leaves scored answers and saved learner records unchanged.
