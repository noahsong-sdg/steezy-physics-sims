# Atomic equilibrium from the caloric reference

## Decision

The candidate passes its declared numerical checks for seven temperatures.
It supplies piecewise thermodynamic consistency without fitting pressure data.
It remains an offline candidate. Physical phase-equilibrium and surface acceptance remain open.

## Problem, cause, and change

The phase-energy account uses caloric enthalpies, while the count model uses an independent Antoine pressure fit.
Their inferred latent heats differ by kilojoules per mole.
In simple terms, the heat model and pressure model do not describe exactly the same phase equilibrium.
An energy balance can close while those constitutive inputs disagree.

The new `atomic_equilibrium.rs` uses the shared caloric functions and the chemical-potential equality between gas and liquid.
The caloric module now also evaluates liquid entropy and ideal atomic gas entropy.
Existing enthalpy and kinetic-energy calculations retain their expression order and outputs.
The gas entropy reference comes from the inspected WebBook CODATA entry at 298.15 K and 1 bar.
The liquid entropy uses the source G coefficients, with no fitted offset.

This approach exposes a pressure-like quantity derived from the same thermodynamic description as the heat account.
It avoids fitting a pressure correction that could hide the original discrepancy.
The existing Antoine path remains available for comparison and retains its outputs.

## Equations and limits

The [protocol](../../requirements/studies/S-01-ATOMIC-EQUILIBRIUM.md) defines coefficients, domains, and checks.
Let `L = Hg − Hl` and `ΔS = Sg − Sl`.
Chemical-potential equality gives `ln(f/Pa) = ln(100000) − L/(RT) + ΔS/R`.
Within each coefficient interval, the resulting derivative satisfies `RT² d ln(f)/dT = L`.

Here, `f` is atomic fugacity: the pressure-like quantity in the atomic chemical potential.
It equals atomic partial pressure only under the ideal gas approximation.
It is not automatically total vapor pressure.
The candidate excludes molecular species, ions, nonideal gas corrections, and liquid pressure corrections.
It also excludes isotope corrections and substrate-bound lithium.

The liquid coefficient intervals have a retained junction discontinuity.
At 700 K, the high-minus-near-low log-fugacity difference is 1.615e-4, or about 0.016% in fugacity.
The latent-heat difference is −0.3945 J/mol.
No smoothing or offset adjustment was applied.
The derivative identity is therefore piecewise, not a claim of a globally continuous thermodynamic potential.
The exact junction uses a five-point forward derivative on the high-temperature branch.
Dynamic temperature feedback must assess this junction before physical use.

## Numerical evidence

| Check | Maximum relative error | Declared limit |
| --- | --- | --- |
| Independent entropy integration | 3.331e-16 | 1e-12 |
| Independent fugacity expression | 5.330e-15 | 1e-12 |
| Independent latent heat | 4.441e-16 | 1e-12 |
| Fugacity derivative versus latent heat | 4.058e-10 | 1e-8 |

The Python reference integrates Cp/T independently for liquid entropy and ideal gas entropy.
It does not use the Rust entropy values to construct its reference.
The coefficient data are shared, so this is implementation verification, not an independent physical dataset.

All 11 atomic-equilibrium Rust tests pass, including the inherited caloric tests.
The adjacent phase-energy suite passes all 29 tests.
Recompiled caloric, wall-film, and phase-energy CSV files are byte-identical to their retained baselines.
The persisted-input tests reject missing cases, duplicates, stale schemas, and nonfinite values.

The first six-point candidate output and evidence remain under `initial-six-point-*` in the output directory.
The final campaign adds 700 K for all six selected integer-temperature JANAF comparisons.
No acceptance limit changed.

## Source comparisons

The candidate differs from JANAF atomic fugacity by 0.0031–0.0248% at 500, 600, 700, 800, 1000, and 1500 K.
Latent-heat differences remain within 2.23 J/mol.
There is no direct JANAF row at the additional 574 K point.
These differences are diagnostic observations, not newly chosen physical acceptance limits.
The caloric fit and JANAF share source history.
The gas entropy reference also differs slightly from the JANAF displayed reference.
Do not interpret close source agreement as a device measurement.

Sources checked:

- [WebBook lithium caloric data and CODATA reference](https://webbook.nist.gov/cgi/cbook.cgi?ID=C7439932&Mask=FFFF).
- [JANAF atomic gas table](https://janaf.nist.gov/tables/Li-005.txt).
- [Previous pressure-source comparison](../graduate-lithium-janaf-20261130/README.md).

The original exact-454 K caloric audit failure remains unchanged.
The older pressure-fit disagreement also remains retained.

## Reproduction

```sh
/Users/noahs/.cargo/bin/rustc --edition=2021 --test scientific/continuous-extraction/atomic_equilibrium.rs -o /tmp/atomic-equilibrium-tests
/tmp/atomic-equilibrium-tests
/Users/noahs/.cargo/bin/rustc --edition=2021 -O scientific/continuous-extraction/atomic_equilibrium.rs -o /tmp/atomic-equilibrium
/tmp/atomic-equilibrium > output/graduate-atomic-equilibrium-20261130/results.csv 2> output/graduate-atomic-equilibrium-20261130/junction.log
/Users/noahs/Developer/salamander-env/envs/moose/bin/python scientific/continuous-extraction/audit_atomic_equilibrium.py
```

Use the retained JANAF snapshot or retrieve it with the commands in the previous source-comparison report.
The output directory contains `results.csv`, `junction.log`, and `evidence.json` with source and implementation hashes.
The standalone caloric binary reports unused entropy helpers because its original CSV does not export entropy.
This warning does not change the preserved CSV schema.

## Remaining requirements

Quantify reference uncertainty and compare atomic fugacity with applicable pressure and speciation evidence.
Do not replace total vapor pressure with atomic fugacity without examining molecular contributions.
Use separate sensitivity runs to compare constitutive choices before dynamic wall coupling.
Keep the actual surface law and all app integration behind physical acceptance.

## Final software checks

The parser also rejects a negative absolute-error field.
`npm run typecheck`, `npm run typecheck:infrastructure`, `npm run build`, `npm run check:site`, and `git diff --check` pass.
The existing build chunk-size warning remains. No app execution path changes.
