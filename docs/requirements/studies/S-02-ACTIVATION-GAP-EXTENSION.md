# S-02: Available product-data extension

Preserve the completed isomer study and its failed completeness criterion.
Add the published Hf182m, Ta182m, and Tc100 neutron evaluations to a separate library.
Match each target to the retained ENDF/B-VIII.0 decay evaluation before reconstruction.
Require equal atomic number, mass number, and nuclear-level number.
Allow at most 100 eV excitation-energy difference for published rounding differences.
Permit the declared Ta182_m1 neutron label to map to Ta182_m2 only after these physical-state checks pass.
Keep the raw evaluation unchanged. Record both names, both levels, both excitation energies, and all hashes.
Do not replace decay half-lives with stable flags from neutron evaluations.

Retain all initial-material transport data, source geometry, native rates, and physical qualification limits.
Reconstruct product cross sections at 293.6 K with the existing NJOY executable.
Supplement explicit physical reaction channels from the original evaluation.
Keep missing residual-state branches inside the existing overcounted branch sensitivity.

Include total-inelastic transitions from available metastable parents to the other retained states of the same isotope.
Retain parents and give each alternative the full rate in the upper sensitivity. Do not report these coefficients as branching fractions.

Repeat both backings, both neutron seeds, and both energy grids.
Keep the existing first-entry and 1e-9 missing-event criteria unchanged.
Test total missing cross-section caps of 1, 1000, and 1000000 barns.
Report the remaining missing states by their atom-time contributions.
Do not call an assumed cross-section cap evaluated neutron data.
Compare emission and the fixed-operator temperature conclusion with the previous study.
Retain failed reconstruction and coverage results. Keep app admission false.
