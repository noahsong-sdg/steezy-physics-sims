# Isomer coverage and charged decay heat

Date: 1 December 2026.
This study extends the current target study for both backings.
All results remain conditional numerical evidence. Physical qualification and app admission remain false.
Read the [compact evidence](evidence/summary.json) and [prospective controls](../../requirements/studies/S-02-ISOMER-ELECTRON-CONTROLS.md).

## Correct the coverage interpretation

The old coverage check obtained required neutron channels from each decay-chain reaction list.
Some lists were empty even when the product had no neutron evaluation.
Thus an empty list could hide missing data. W180_m1 and W186_m1 expose this error.
The earlier 8.81e-10 steel path bound covered listed channels, not every missing neutron evaluation.
Do not use that number to claim activation completeness.
The earlier source, inventory, photon, and temperature results retain their original bytes and limited scope.

The new check tests library membership directly.
A separate chain copy marks empty-list states for coverage checks only. These markers never enter the physical rate solve.
This preserves historical receipts while correcting the new coverage test.
A regression test verifies both missing and present library cases and preserves known isomer decay data.

## Expanded production and missing interactions

All eight cases finished: two backings, two neutron seeds, and two energy grids.
Each case adds 214 metastable alternatives from 194 available ground-state evaluations.
Each alternative receives the full total inelastic production rate. This deliberately overcounts competing states.
Group maxima include internal cross-section peaks. Flux allowances add five sampled standard errors.
These allowances are not a simultaneous confidence interval. Empty sampled groups remain a limitation.

All eight expanded first-state-entry bounds reach the probability ceiling of one.
This does not predict a missing neutron interaction. Many populated isomers decay before another neutron interaction.
The decay-only sensitivity keeps known decays active and suppresses missing neutron rates explicitly.
For an initially empty state, a positive activity/feed envelope A gives:

```math
N(t) <= min(A/lambda, T A),
integral_0^T N(t) dt <= T min(A/lambda, T A).
```

The finite exposure T prevents a long half-life from creating an artificial residence time.
Sum these atom-time bounds, multiply by the regional flux upper estimate, and apply an assumed total cross-section cap.
Add the separate bound for entry into states without usable decay data.
This bounds the first missing event under the declared assumptions. It does not supply missing nuclear data.
The audit also writes each case's exact suppressed-channel classes and region assignments.
Those external records preserve empty lists explicitly; the compact evidence retains their names and hashes.

| Quantity, worst retained case | Copper | Stainless steel |
|---|---:|---:|
| Conditional time-uniform recoverable emission | 117.665 µW | 60.0597 µW |
| Missing-neutron-event coefficient, per barn | 3.272e-11 | 4.029e-8 |
| Largest cross-section cap that permits the 1e-9 event criterion | 30.566 barn | 0.024585 barn |
| Additional unresolved-decay-entry bound | 1.194e-18 atoms | 9.485e-12 atoms |

A one-barn assumption passes the copper criterion but fails the steel criterion.
No physical evidence establishes that cap for every missing state.
The 1000-barn and one-million-barn tests do not close either material's completeness requirement.
Steel's largest missing atom-time terms include Hf182_m1, Ta182_m2, and Tc100, not only the tungsten isomers.
Use these terms to select new data work. Do not spend effort only on the states first noticed.

## Resolve tritium energy at the film boundary

The model uses published Geant4 ESTAR total electron stopping tables at a pinned revision.
The evidence records the URL, revision, raw-source hash, material composition, and density.
This reuses published data; it does not run Geant4 particle transport or query new NIST tables.
The [Geant4 source](https://github.com/Geant4/geant4/blob/master/source/processes/electromagnetic/standard/src/G4ESTARStopping.cc)
and [NIST method](https://pml.nist.gov/PhysRefData/Star/Text/method.html) define the data quantities and limits.
Acknowledgment: Geant4 Collaboration; Geant4 ESTAR data from the NIST database.
The pinned source and license URL remain in the retained data receipt.

Continuous slowing down integrates range R(E) = integral dE/S(E).
A straight electron path deposits the energy lost before it reaches a material boundary.
The remaining energy enters the next layer or leaves the target.
The model integrates beta energy, isotropic direction, and source depth.
It tests three quadrature levels, two sub-1-keV extrapolations, and stopping scales 0.5, 1, and 2.
All twelve backing/hypothesis cases pass the 0.005 deposition-fraction refinement criterion.
The largest final fraction difference is 0.003722. Every energy account closes within 1e-12 relative error.
The evaluated endpoint is 18590 eV. The assumed spectral mean is 5695.60 eV, within 0.10% of the evaluated 5690 eV.
Matching this mean does not validate the entire beta spectrum.

| At 15 s, seed 808, fine energy grid | Copper | Stainless steel |
|---|---:|---:|
| Tritium emitted power | 25.0195 µW | 25.0195 µW |
| Film deposition, nominal stopping | 0.6949 µW | 0.6949 µW |
| Backing deposition, nominal stopping | 12.1623 µW | 12.1623 µW |
| Energy leaving the target | 12.1623 µW | 12.1623 µW |
| Remaining recoverable emission, not transported by this beta model | 0.8209 µW | 0.1874 µW |

Both backings stop the transmitted tritium electrons in this straight-path model.
The nominal stopping test uses the square-root extrapolation below 1 keV.
Across the six hypotheses, film deposition is about 0.368–1.305 µW; target deposition is about 12.694–13.162 µW.
These are assumed sensitivities, not confidence limits.

The actual scenario film density is 0.0166586 g/cm³, from its column density and thickness.
It is not an established solid LiT density.
The model uses LiH electronic stopping with an explicit Li7-H3 isotope-mass correction.
The nominal maximum film range is about 0.558 mm, much greater than the 1 µm film thickness.
Do not transfer these deposition fractions to a dense solid film without recalculation.

Sub-1-keV electrons carry about 0.756% of emitted beta energy in the assumed spectrum.
The nominal maximum-range outer-edge source-area indicator is 1.59%.
Neither indicator bounds all stopping-data errors or radial losses.
Multiple scattering, backscatter, bremsstrahlung relocation, radial transport, and non-tritium charged particles remain unresolved.
Total stopping loss is counted locally in this hypothesis; radiated energy can deposit elsewhere in a real assembly.
The model gives layer totals, not a resolved recipient-depth heat field.

## Effect on the temperature conclusion

The new regional emission envelope changes the earlier concentrated source normalization by about 0.1381% for steel.
Copper changes by less than 2e-10 relative.
For the same fixed linear thermal operator and footprint-film source shape, all temperature increments scale with source power.
This is an exact scaling of that numerical hypothesis, not a new solver campaign or a universal temperature bound.
The scaled peak increments are 1.2382e-5 K for copper and 1.0742e-5 K for steel.
The retained final refinement differences remain below 9.504e-9 K after scaling.
Both film heat-capacity hypotheses retain the same result at the reported precision.
The conditional delayed-heat conclusion therefore does not need another expensive thermal campaign now.
This calculation includes the full conditional recoverable emission once. Do not add the beta power to it again.
Missing neutron data, material properties, and deposition assumptions still prevent physical acceptance.

## Physical benchmark boundary

The [JADE benchmark request](https://github.com/JADE-V-V/JADE/issues/451) identifies FNG-ITER shutdown dose as NEA-1553/55.
It states that inputs and experimental data are restricted to SINBAD users and are not freely redistributable.
We do not have that input package. No local shutdown-dose reproduction is claimed.
The existing FNG streaming calculation tests prompt transport, not the complete shutdown-dose chain.
Published OpenMC comparisons are useful method evidence, not our experimental qualification.

Before a physical comparison, retain irradiation history, alloy impurities, geometry, detector response, and measured cooling-time data.
Reserve detector/time observations before adjusting the model.
Require source normalization and energy balance before comparing dose rates.
Then report calculation/measurement ratios with both uncertainties and their correlations.
Use a predeclared two-combined-standard-error component check where the uncertainty model permits it.
Do not claim a global confidence level from many component checks.
Keep each failed comparison and explain its transfer limits to the target.
No criterion can replace missing original measurements.

## Fixes and verification

| Problem | Technical cause | Simple explanation | Fix and choice |
|---|---|---|---|
| Empty reaction lists hid missing evaluations. | Coverage inferred expected channels from an incomplete list. | No listed channel looked like no missing data. | Check library membership in a separate coverage chain. This corrects the boundary without changing frozen receipts. |
| A long-lived product gave an artificial interaction estimate. | A steady-state lifetime estimate exceeded the finite irradiation time. | The product had not had time to accumulate that many atoms. | Use the smaller lifetime and buildup bounds. This follows the positive rate equation without fitting a factor. |
| An unknown daughter stopped result writing. | The summary indexed a daughter absent from the decay chain. | A missing state had no record to read. | Classify absent daughters as unresolved. This preserves their count instead of discarding it. |
| Hard-coded endpoint and radius could differ from the scenario. | The beta path duplicated evaluated and geometry inputs. | Two copies could describe different targets. | Read retained inputs and hash them. This preserves one source of truth. |
| Non-finite path lengths could produce invalid output. | The stopping inverse checked negativity only. | An invalid distance could pass through the calculation. | Require finite nonnegative paths. This enforces the physical domain. |
| The new lesson did not appear in the contents. | The renderer lists only registered topics. | A direct link existed, but readers could not find it in the contents. | Register the section in the existing topic list. This preserves the renderer and tests normal navigation. |
| An archived-path test failed on macOS aliases. | `/var` and `/private/var` identified the same directory through different path strings. | The source file was correct, but its directory comparison failed. | Resolve both paths before matching the snapshot root. Keep byte-hash checks unchanged. |
| Concurrent edits stopped the live-source audit. | A shared source file no longer matched the retained input hash. | The study and working tree described different versions. | Run the audit from a committed source snapshot. Keep raw-data hashes strict and leave the concurrent edits unchanged. |
| The audit command initially lacked its helper import path. | A direct helper import preceded the existing environment setup. | The test environment hid the missing setup step. | Import the established setup module first. A fresh-process test now checks the real command environment. |
| Exact audit equality rejected a correct JSON round trip. | NumPy and Python accumulated floating-point sums differently. | The same sum differed at the last bits. | Use a 2e-15 relative allowance, with zero absolute allowance. Do not weaken physical gates. |

The [verification record](verification.json) gives exact checks and results.
The [failure record](failures-and-provenance.json) preserves rejected attempts and source identities.
Raw histories, libraries, source tables, and full result fields stay outside Git under `output/`.
Run `audit_isomer_electron.py` with a new directory to repeat the retained-input audit.
For archived verification, execute the committed snapshot copy and give the original repository path as the second argument.
Only repository Python source paths map to the snapshot; raw data must still match their original hashes.
The verification record identifies the exact snapshot commit and command.
The [tutorial](../../UNDERSTANDING-MASS-SPINNER-07.md#isomer-beta-evidence) gives derivations, predictions, and assessment criteria.

## Next evidence that can change the decision

Obtain applicable neutron evaluations or defensible reaction bounds for the leading missing steel states.
Replace the low-density LiH-to-LiT hypothesis with a measured or independently justified target material model.
Use electron transport with scattering and recipient-depth deposition before claiming a resolved charged heat field.
Obtain an accessible shutdown-dose benchmark package before reporting experimental activation validation.
Continue discharge, material-failure, and actual learner assessment work under their existing open requirements.
Do not describe this study as complete activation, safe hardware, or whole-project graduate acceptance.
