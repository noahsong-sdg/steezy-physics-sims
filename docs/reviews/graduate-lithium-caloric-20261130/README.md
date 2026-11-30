# Liquid caloric properties and gas energy reference

## Decision

The formula and derivative checks pass.
The declared exact-temperature source-table check fails at its first row.
Keep the caloric admission and wall-energy coupling open.
Do not change the acceptance limit or hide the failed comparison.

## Source evidence

The [NIST lithium record](https://webbook.nist.gov/cgi/cbook.cgi?ID=C7439932&Mask=FFFF) gives liquid Shomate intervals of 453.69–700 and 700–1620.12 K.
Its listed gas Shomate fit starts at 1620.12 K.
The gas formation enthalpy review value is 159.3 ± 1.0 kJ/mol at 298.15 K.
The [liquid table](https://webbook.nist.gov/cgi/cbook.cgi?ID=C7439932&Mask=FFFF&Table=on&Type=JANAFL) displays a first temperature of 454 K.
That row gives Cp 30.39 J/mol/K, entropy 46.90 J/mol/K, and enthalpy increment 4.80 kJ/mol.
The selected liquid fits refer to Chase (1998).
No thin-film or isotope-specific correction is supplied by these inspected entries.

## Execution path and change

The finite-film reference currently exports kinetic energy and gas-bath energy.
It lacks film internal energy and a common phase reference.
A desorption barrier cannot supply that missing caloric function.
A shared energy zero is required before calculating heat from a changing film inventory.

The new Rust module implements liquid Cp and referenced enthalpy from the source coefficients.
It retains both polynomial intervals and their discontinuity.
Only a negligible condensed-phase pV approximation could convert this enthalpy to liquid internal energy.
That approximation and pressure corrections need a physical scope assessment.

The gas function uses a separately declared ideal atomic approximation with Cp = 5R/2.
It anchors the common reference at the cited gas formation value.
It does not extrapolate the high-temperature gas Shomate polynomial into the separator range.
The bulk gas energy contains 3RT/2 above its reference offset.
The crossing energy contains 2RT above the same offset.
This distinction preserves the previously verified boundary moment.
Excitation, ionization, dimers, and nonideal effects remain outside this approximation.

## Checks and retained failure

All six Rust tests pass.
Independent integration of Cp agrees with within-interval enthalpy changes to relative error 1.83e-15.
The independently rearranged gas formulas agree to relative error 3.34e-16.
The largest Cp difference from the rounded source table is 0.004056 J/mol/K, below the 0.0051 display limit.

At exact 454 K, the polynomial gives an enthalpy increment of 4807.3226 J/mol.
The difference from the source display is 7.3226 J/mol, above the declared 5.1 limit.
The other selected temperature rows pass that limit.
The audit correctly reports FAIL and returns a nonzero exit code.
Its original outputs remain in the evidence directory.

The lower endpoint, 453.69 K, gives 4797.9007 J/mol and entropy 46.90224 J/mol/K.
Both round to the source's first-row values.
At exact 454 K, entropy instead rounds to 46.92.
This supports an inference that the source rounded its first temperature label.
The generator's unrounded temperature has not been directly established.
The diagnostic does not replace the original failed gate.

At 700 K, the high-minus-low polynomial differences are 0.0003005 J/mol/K in Cp and 0.39447 J/mol in enthalpy.
No smoothing or fitted offset was applied.
The persisted-input checks reject stale, duplicate, missing, and nonfinite records.

## Reproduction and verification

```sh
/Users/noahs/.cargo/bin/rustc --edition=2021 --test scientific/continuous-extraction/lithium_caloric.rs -o /tmp/lithium-caloric-tests
/tmp/lithium-caloric-tests
/Users/noahs/.cargo/bin/rustc --edition=2021 -O scientific/continuous-extraction/lithium_caloric.rs -o /tmp/lithium-caloric
/tmp/lithium-caloric > output/graduate-lithium-caloric-20261130/results.csv 2> output/graduate-lithium-caloric-20261130/junction.log
/Users/noahs/Developer/salamander-env/envs/moose/bin/python scientific/continuous-extraction/audit_lithium_caloric.py
```

The final command currently fails for the recorded source-table reason.
The [protocol](../../requirements/studies/S-01-LITHIUM-CALORIC.md) retains its original budgets.
`evidence.json` contains the comparison, limits, and source/input hashes.
`endpoint-diagnostic.json` contains the separate precision investigation.

`npm run typecheck`, `npm run typecheck:infrastructure`, `npm run build`, `npm run check:site`, and `git diff --check` pass.
The existing build chunk-size warning remains.
No app execution path or prior solver output changes.

## Remaining work

Resolve the source temperature precision without treating a fitted interpretation as independent evidence.
Then assess common-reference phase energies, pressure corrections, and caloric/vapor-pressure consistency.
Keep bulk liquid properties separate from substrate-bound energetics and measured surface kinetics.
Complete film/wall storage and temperature feedback only with these assumptions visible.
