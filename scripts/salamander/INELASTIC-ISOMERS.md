# Evaluated inelastic-isomer production

Date: 2026-11-27

The activation chain's reaction enumeration has no same-isotope `(n,n')` conversion.
The supplement therefore omitted long-lived isomers produced by inelastic scattering.
In simple terms, the transport model scattered the neutron, but the inventory could forget that the nucleus remained radioactive afterward.

`lumped_products.fold` now also reads explicitly identified MF8/MF10 inelastic products from the original ENDF/B-VII.1 evaluations.
The existing sparse extra-production matrix applies ground-state loss and isomer gain equally.
The coverage bound, inventory histories and charged-emission bound all consume that shared function.
This avoids modifying OpenMC's global reaction definitions or adding a second inventory solver.
Ground-returning scattering does not remove atoms.

Among the actual initial isotopes, only Nb93 has an explicit MF8/MF10 MT4 production section.
Its MF8 identifies LFS=1, excitation 30820 eV, half-life 508118000 s.
The ENDF/B-VIII.0 decay evaluation identifies Nb93_m1 at 30770 eV.
The reader retains the exact original evaluated identity signature; a changed or unidentified state fails explicitly.
It does not generally equate the ENDF final-level index with a metastable ordinal.
MF10 production cross sections include evaluated feeding and are collapsed against each region's measured spectrum.

W183's original prompt MT56 level is 308950 eV, while its decay isomer is 309493 eV and has level index 7.
A nearby energy is insufficient evidence to identify those states.
That production path remains unresolved, as do the other outstanding metastable branch requirements.
No missing section is interpreted as proof of zero isomer production.

Regression controls cover the original Nb93 threshold, changed identity rejection, missing MF8 identity, conservation of conversion atoms, preservation of existing MT5 production, and decay across shutdown.
The retained dependency hashes reject older coverage results after this model change.
Version 5 bounds remain historical and must not qualify the changed model.

The extension remains `qualified: false` and is not connected to the app.

## Retained checks

Evidence is under `/Users/noahs/Developer/fusion-framework-benchmark/`, tagged `v6-r2`.
The initial `v6` attempts are retained as failed diagnostics; a NumPy list-record array required an explicit length check.
The corrected regression run passed all four new tests.
The complete Python suite passed 55 tests (`isomer-tests-v6-r2.log`).
`npm run typecheck`, `npm run build` and `git diff --check` passed.
The build retained the existing large-chunk warning.
A direct stale-version-5 dependency check rejected the changed `lumped_products.py` hash as expected.

All four refreshed coverage calculations passed the conditional omitted-event gate.
Copper's bounds are 1.28717e-13 and 1.31980e-13; steel's are about 1.44e-10 and 1.45e-10.
These bounds cover unsupported paths within the supplied model, not primary branches absent from it.

The independent Nb93 production collapse gives 1125.27 ± 52.81 atoms/s at 8 backing regions and 1123.57 ± 60.75 atoms/s at 16.
The uncertainty shown is the conservative sum of reported flux standard errors, not a simultaneous confidence interval.
The comparison changes source depth, energy grouping and seed together, so it does not isolate convergence errors.

The refreshed 16-region charged-emission upper bounds are 61.3851474 µW for copper and 24.9508504 µW for steel.
The added steel term is about 6.25 pW in this deliberately conservative envelope.
The app-mesh all-decay comparison rises are 0.000157468 K and 0.0000709290 K, respectively.
These are conditional analytical cell bounds, not newly verified native delayed-profile convergence.
Previous native comparison runs retain their original inputs and provenance.

All four refreshed inventory histories completed, with 19 retained times in each region.
The 8-region steel history contains 11252.7293 additional Nb93_m1 atoms at shutdown compared with version 5, consistent with the independent 10-second production collapse.
The machine-readable closeout is `isomer-verification-v6-r2.json`.
Outstanding requirements remain other metastable branches, stored excitation/cutoff energy accounting, independent refinement checks and final delayed-profile thermal coupling.
