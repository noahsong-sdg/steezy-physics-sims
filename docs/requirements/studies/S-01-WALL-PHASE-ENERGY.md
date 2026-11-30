# S-01: Fixed-temperature gas and liquid-film energy account

## Scope and question

Can the existing local finite-film reference conserve energy with a shared gas/liquid reference?
This study verifies energy accounting under prescribed gas and wall temperatures.
It does not admit the caloric data, pressure law, surface kinetics, or isotope corrections for a device.
The failed caloric table check and phase-consistency discrepancy remain open.
Do not connect this study to the app before physical acceptance.

## Execution path and missing term

`wall_film.rs::step` calculates gas/film counts and crossing kinetic energies.
Its bath account contains gas kinetic energy only.
It cannot determine wall heat when the film inventory changes.
The missing terms are liquid-film storage and the shared gas formation-energy reference.
Reuse the existing count step without changing its physical law.

## Equations

Let `N*` denote the existing atom count scale and `NA` the Avogadro constant.
Let `G` and `M` denote scaled gas and film counts.
Gas and film energies are `Ug = N* G ug/NA` and `Uf = N* M ul/NA`.
Use `gas_internal(Tg)` for `ug` and `liquid(Tw).enthalpy` for `ul`.
The second relation neglects liquid pressure-volume energy. It is a declared approximation.

The molar crossing energy is `eg(T) = ug(T) + RT/2`.
For captured count `C` and returned count `D`, use:

- `Qcross = N*/NA [C eg(Tg) − D eg(Tw)]`.
- `Qgas = ΔUg + Qcross`, positive for heat supplied by the gas bath.
- `Qwall = Qcross − ΔUf`, positive for heat removed by the wall bath.
- `ΔUg + ΔUf = Qgas − Qwall`.

There is no tangential drift, moving wall, mechanical work, or finite wall heat capacity in this study.
A common molar energy shift must leave both bath heats unchanged because atoms are conserved.
The independent reference uses analytic continuous-time wet/dry inventories and integrated crossing counts.
Do not use the discrete result as its reference solution.

## Declared campaign and budgets

Use wall temperatures 500, 574, and 800 K; gas/wall ratios 0.75, 1, and 2.
These cases remain inside the declared gas caloric domain.
Use initial gas counts 0.1, 1, and 100; film counts 0 and 1.
Use exchange probabilities 0.01 and 1; scaled durations 1 and 10.
Use 128, 512, and 2048 steps. This gives 648 rows.

Before the acceptance run, declare:

- Atom and total energy residuals below 1e-12 of their extensive account scales.
- Independent final inventory and heat errors below 0.005 of their stated scales.
- Changes from 512 to 2048 steps below 0.005 with the same scales.
- Shared-reference invariance below 1e-10 relative to the thermal/phase energy scale, for a 1 MJ/mol shift.
- Exact old wall-film CSV identity after the visibility change needed for reuse.

Use total initial atoms for inventory normalization.
For heat, use the larger of the reference heat magnitude and initial atom count times the larger phase/crossing energy magnitude.
Reject stale schemas, missing cases, duplicate cases, and nonfinite fields.
Test wet equilibrium, dry return, film growth, film depletion, unequal temperatures, and common-reference invariance.
No numerical pass closes a physical acceptance requirement.
