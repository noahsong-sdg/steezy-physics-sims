# Threshold-scaled lithium rate integration

Date: 29 November 2026, Pacific time.

## Problem and fix

The [uniform-grid study](../graduate-lithium-rates-20261129/README.md) failed the inner-shell refinement screen at four low electron temperatures.
The final energy segment spans 64.9 to 2,000 eV.
At 0.5 eV electron temperature, its 1,024 uniform intervals are too wide to resolve the near-threshold contribution.
In simple terms, most grid points lie where the integrand contributes almost nothing.

The revised [Rust reference](../../../scientific/electron-applicability/lithium_rates.rs) adds an explicit `--scaled` mode.
It uses `x = (E - I) / Te` for each subshell threshold I.
It splits x at 1, 5, 20, and 50 where applicable.
It factors out `exp(-I/Te)` and restores that factor after integration.
This places grid points on the thermal energy scale without changing the cross-section model.

The method retains composite Simpson quadrature and the original temperature/upper-energy cases.
It avoids a much larger uniform grid and a new adaptive-solver dependency in the Rust reference.
It rejects a positive integral whose final rate underflows to zero.
The default command retains the uniform method; its generated CSV is byte-identical to the earlier CSV.
The previous failure remains available.

## Numerical results

The [prospective protocol](../../requirements/studies/S-01-SEPARATION.md) retains the 0.1% criterion.
All fourteen subshell results pass finest-refinement, upper-energy comparison, and adaptive-reference checks.
The largest relative difference from the independent adaptive reference is 5.25e-11.
The independent implementation shares the theoretical cross sections. It does not validate those cross sections physically.

Eight Rust tests pass, including the three inherited fit tests.
The new analytic control uses a constant cross section above 64.9 eV at four electron temperatures.
It includes the previously difficult 0.5 eV case.
The test also demonstrates that the old uniform calculation fails a 1% comparison on that manufactured case.
Invalid bounds, invalid interval counts, and positive-rate underflow have explicit checks.

## Physical limits

The assumed Maxwellian distribution and electron temperatures remain study inputs.
The near-threshold contribution to the valence rate remains large at low temperature.
Neither numerical agreement nor the new integration variable removes the source paper's low-energy discrepancy.
Subshell rates remain separate. They do not establish net charge-state production.
The model still lacks the complete reactions, electron-energy balance, transport losses, and magnetic applicability evidence needed for discharge closure.
No app integration is permitted by this study.

## Evidence

- [All 42 scaled rate rows](../../../output/graduate-lithium-rates-scaled-20261129/rates.csv).
- [Per-channel decisions and source snapshots](../../../output/graduate-lithium-rates-scaled-20261129/evidence.json).
- [Independent adaptive audit](../../../output/graduate-lithium-rates-scaled-20261129/audit-rates.py).
- [Eight Rust test results](../../../output/graduate-lithium-rates-scaled-20261129/tests.log).

Continue with near-threshold data and the complete collision/chemistry set.
Keep the complete S-01 requirements open.

## Final checks

The largest relative finest-refinement change is 7.86e-10.
The largest upper-energy comparison is 6.54e-8.
Eight Rust tests, the adaptive audit, default-CSV comparison, both project typechecks, build, and site asset check passed.
The build retains its bundle-size warning. `git diff --check` passed.
No browser behavior changed.
