# Wall equilibrium-law sensitivity with fixed physical inventories

## Decision

The two laws give different film-depletion results in 18 of 216 paired fine-step cases.
The largest final gas difference is 29.57% of the initial total atoms.
All 1296 rows pass the declared numerical checks.
This establishes conditional constitutive sensitivity, not physical acceptance of either law.

## Problem and execution path

The wall-film model scales counts by an equilibrium atom count.
Changing the equilibrium law changes that scale.
Using the same dimensionless initial counts with each law would compare different physical initial inventories.
In simple terms, that procedure would start the two calculations with different numbers of atoms.
It would hide part of the pressure-law sensitivity.

The new campaign fixes initial gas atoms, initial film atoms, and elapsed seconds for each pair.
It reuses `wall_phase_energy.rs::advance` for counts and energy accounting.
The candidate only changes the equilibrium return scale using `atomic_equilibrium.rs`.
The capture frequency, exchange probability, temperatures, volume, and area remain the same within each pair.
Required shared items gain crate visibility; their calculations do not change.

This avoids a second count solver or energy account.
It also preserves both constitutive descriptions rather than silently replacing one with the other.
The original phase-energy and atomic-equilibrium CSV outputs remain byte-identical after recompilation.

## Physical scope

The [protocol](../../requirements/studies/S-01-WALL-CONSTITUTIVE-SENSITIVITY.md) declares the paired inputs and numerical budgets.
The campaign uses the earlier near-equilibrium inventory factors, not a matched 10 Pa device condition.
The gas remains a prescribed local Maxwellian distribution.
The wall temperature is fixed by an external bath.
The film uses bulk liquid caloric data, with no measured substrate residence law or isotope correction.

The original law uses the retained Antoine pressure fit.
The candidate treats caloric atomic fugacity as ideal atomic pressure.
Neither interpretation resolves molecular vapor, measured sticking probabilities, or real surface chemistry.
The common exchange probabilities are assumed values, not measured material properties.
The dry branch retains immediate thermal return of available atoms.
The results do not predict hardware film life or actual wall temperature.

## Results

At 500 K with equal gas/wall temperatures, use original-scale gas 0.1 and film 1.
Set the exchange probability to 1 and the scaled duration to 10.
Both calculations run for 0.00325265 seconds with the same initial physical inventories.

| Output | Original Antoine law | Caloric atomic candidate |
| --- | --- | --- |
| Final film atoms | 1.00940e11 | 0 |
| Integrated wall-bath heat (J) | −2.30453e-7 | −2.56071e-7 |

Negative wall-bath heat means the wall bath supplies energy to the gas/film system.
The candidate depletes the film; the original law retains a film.
Their final gas difference is 9.095% of the initial total atoms in this pair.
All changed depletion decisions also occur in the independent analytic reference.
There are six changed pairs at each of the three wall temperatures.
Some pairs differ only in assumed exchange probability and elapsed seconds; they are not independent experiments.

The maximum 29.57% inventory difference is a model-choice diagnostic over this campaign.
Do not use it as a universal device error bar, a probability distribution, or a complete uncertainty bound.
The source laws share some data history and omit common physical mechanisms.

## Verification

| Check | Maximum normalized error | Declared limit |
| --- | --- | --- |
| Atom conservation | 3.998e-13 | 1e-12 |
| Phase-energy conservation | 2.701e-14 | 1e-12 |
| Count scales and elapsed time | 2.443e-15 | 1e-12 |
| Independent final inventories | 1.155e-4 | 0.005 |
| Inventory time-refinement change | 3.462e-4 | 0.005 |
| Independent integrated energies | 1.155e-4 | 0.005 |
| Energy time-refinement change | 3.462e-4 | 0.005 |

The Python reference uses analytic continuous-time wet/dry trajectories and crossing counts.
It computes the candidate fugacity from independent entropy integration.
It checks physical atom totals and signed energy accounts, not only reported residual columns.
It rejects duplicate, missing, stale-schema, nonfinite, and undeclared-law records.

All 45 tests in the Rust harness pass, including five new paired-comparison tests.
The reused caloric tests run through both imported module paths; 45 does not mean 45 new or unique physical checks.
The new tests check fixed physical inventories, unchanged capture frequency, a changed depletion decision, dry supply-limited heat invariance, and invalid simulation inputs.

## Reproduction

```sh
/Users/noahs/.cargo/bin/rustc --edition=2021 --test scientific/continuous-extraction/wall_constitutive_sensitivity.rs -o /tmp/wall-sensitivity-tests
/tmp/wall-sensitivity-tests
/Users/noahs/.cargo/bin/rustc --edition=2021 -O scientific/continuous-extraction/wall_constitutive_sensitivity.rs -o /tmp/wall-sensitivity
/tmp/wall-sensitivity > output/graduate-wall-constitutive-20261130/results.csv
/Users/noahs/Developer/salamander-env/envs/moose/bin/python scientific/continuous-extraction/audit_wall_constitutive.py
```

The output directory retains all rows, paired results, changed depletion cases, budgets, and implementation/protocol hashes.
The initial Antoine scale and elapsed seconds are explicit CSV columns.
The [phase-energy](../graduate-wall-phase-energy-20261130/README.md) and [atomic-equilibrium](../graduate-atomic-equilibrium-20261130/README.md) reports give baseline reproduction commands.

## Remaining work

Repeat the applicability assessment at the actual conditional pressure and inventory range before transferring this result to the separator.
Quantify thermodynamic reference uncertainty separately from this constitutive sensitivity.
Assess molecular contributions and spatial/kinetic validity before selecting a physical return law.
Then extend to finite wall storage and temperature feedback with separate resolution checks.
App integration remains gated by physical acceptance.

## Final software checks

`npm run typecheck`, `npm run typecheck:infrastructure`, `npm run build`, `npm run check:site`, and `git diff --check` pass.
The existing build chunk-size warning remains. No app execution path changes.
