# Activation production data check

Declare before the acceptance run on 30 November 2026.
Check the five reviewed tungsten ground-state and metastable-state channels.
Compare the sum of the original ENDF MF9/MF10 production data with the original MF3 reaction cross section.
Compare the original MF3 result with the processed neutron library.
Use the retained steel spectrum to fold each result into a reaction rate.
Use an independent two-point Gauss integral on each linear interpolation interval.
For MF9, integrate the product of the yield and the reaction cross section.
Do not integrate the yield alone.

Keep the existing 0.1% production closure limit.
Require independent folded integration agreement within 1e-8 relative error.
Retain failed physical-data closure separately from passed integration checks.
Do not normalize inconsistent partial production rates into a pass.
Check material identity against the current delivered-source assembly.
Record source, geometry, material, spectrum, processed data, original data, and code hashes.

This check does not establish complete activation coverage.
Equal material composition does not establish equal irradiation or decay heat.
Keep source history, geometry transfer, secondary-parent coverage, and shutdown heat open.
