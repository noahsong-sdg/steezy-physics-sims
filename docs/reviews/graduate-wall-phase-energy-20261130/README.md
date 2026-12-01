# Fixed-temperature gas and liquid-film energy account

## Decision

The conditional numerical energy account passes its declared checks for all 648 cases.
This result does not admit a physical wall-heating prediction.
The caloric table failure, phase-consistency discrepancy, and unmeasured surface law remain open.

## Problem and execution path

The existing `wall_film.rs::step` calculates captured and returned counts from local wall fluxes.
Its gas-bath account includes kinetic energy but excludes liquid-film storage and the gas formation-energy reference.
In simple terms, it tracks moving atoms but does not account for all energy stored when atoms change phase.
That account cannot provide complete wall heat.

The new `wall_phase_energy.rs::advance` reuses the existing count step.
It applies the gas and liquid functions from `lithium_caloric.rs` with a common energy zero.
It calculates crossing energy, gas storage, film storage, gas-bath heat, and wall-bath heat separately.
Only the required model fields and functions gain crate visibility in the old module.
The old wall-film CSV remains byte-identical after recompilation.

This approach preserves the tested count calculation and avoids a second surface law.
Using a desorption barrier as latent heat would not supply the required phase energy function.
A finite wall temperature solver would add a separate unknown before this account was verified.

## Model and limitations

The [protocol](../../requirements/studies/S-01-WALL-PHASE-ENERGY.md) defines all signs and equations.
Gas-bath heat is positive into the gas.
Wall-bath heat is positive out of the gas/film system.
The total stored-energy change equals gas-bath heat minus wall-bath heat.
There is no tangential drift or mechanical work in this reference.
The fixed wall temperature requires an external bath; the model does not predict wall temperature.

The liquid internal energy uses source enthalpy with liquid pressure-volume energy neglected.
The gas uses an ideal atomic model and its declared reference.
The crossing energy includes the extra RT/2 required by crossing-weighted velocities.
The finite film is bulk liquid, not substrate-bound lithium.
The dry branch permits immediate thermal return and has no measured steel residence law.
The count model uses a 7 u mass, while the bulk caloric inputs have no isotope-specific correction.
This combination is a declared approximation, not validated lithium-7 data.

The gas formation reference carries source uncertainty of 1 kJ/mol.
The phase-energy diagnostic also retains a 1.61–4.42% difference from pressure-slope latent heat at its sampled temperatures.
Neither uncertainty is removed by closing the numerical energy balance.
No coefficients are fitted to force agreement.

## Evidence

The campaign uses three wall temperatures, three temperature ratios, three initial gas inventories, and two initial film inventories.
It also uses two exchange probabilities, two durations, and three step counts.
The independent Python reference uses analytic continuous-time wet/dry inventories and integrated crossing counts.
It evaluates phase energies in a separate expression.
This is an independent time solution, not an independent measurement or thermodynamic dataset.

| Check | Maximum error | Declared limit |
| --- | --- | --- |
| Atom conservation | 9.690e-15 | 1e-12 |
| Total energy conservation | 1.206e-15 | 1e-12 |
| Atom count scale | 1.555e-15 | 1e-12 |
| Common-reference invariance | 5.889e-13 | 1e-10 |
| Independent final inventory | 8.890e-5 | 0.005 |
| Final inventory time change | 2.665e-4 | 0.005 |
| Independent integrated energy | 8.890e-5 | 0.005 |
| Integrated energy time change | 2.665e-4 | 0.005 |
| Independent discrete account | 1.542e-14 | 1e-12 |

The common-reference check shifts both phase energies and crossing energies by 1 MJ/mol.
It accumulates absolute step heat differences before normalization, rather than allowing cancellation between steps.
The audit rejects missing cases, duplicate cases, stale schemas, and nonfinite values.

All 28 Rust tests pass, including six new tests.
They cover wet equilibrium, dry return, film growth, film depletion, unequal temperatures, reference shifts, and caloric domain failures.
The other 22 tests check the reused count, moment, applicability, and caloric components.

## Reproduction

```sh
/Users/noahs/.cargo/bin/rustc --edition=2021 --test scientific/continuous-extraction/wall_phase_energy.rs -o /tmp/wall-phase-energy-tests
/tmp/wall-phase-energy-tests
/Users/noahs/.cargo/bin/rustc --edition=2021 -O scientific/continuous-extraction/wall_phase_energy.rs -o /tmp/wall-phase-energy
/tmp/wall-phase-energy > output/graduate-wall-phase-energy-20261130/results.csv
/Users/noahs/Developer/salamander-env/envs/moose/bin/python scientific/continuous-extraction/audit_wall_phase_energy.py
/Users/noahs/.cargo/bin/rustc --edition=2021 -O scientific/continuous-extraction/wall_film.rs -o /tmp/wall-film-baseline
/tmp/wall-film-baseline > /tmp/wall-film-after-phase.csv
cmp output/graduate-wall-film-20261130/results.csv /tmp/wall-film-after-phase.csv
```

The output directory contains the raw CSV and `evidence.json` with protocol, implementation, and input hashes.
The final comparison returns zero and prints no differences.

## Remaining requirements

Resolve or bound the caloric and pressure-law discrepancy against a declared physical heat-output budget.
Establish applicable film and substrate properties, surface exchange probabilities, and spatial assumptions.
Then extend the account to finite wall storage and temperature feedback with separate resolution checks.
Keep these offline results separate from app and hardware claims until physical acceptance.

## Final software checks

`npm run typecheck`, `npm run typecheck:infrastructure`, `npm run build`, and `npm run check:site` pass.
`git diff --check` passes. The existing build chunk-size warning remains.
No app runtime path changes in this work.
