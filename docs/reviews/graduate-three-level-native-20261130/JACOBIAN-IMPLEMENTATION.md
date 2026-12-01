# Analytic Jacobian candidate

Date: 2026-11-30. Status: derivative follow-up and complete coupled replay pass.

## Cause and change

The existing Newton solver repeats the full residual calculation for each central perturbation.
Each residual calculates all three line fields.
In simple terms, the solver repeats the radiation work to measure each small parameter change.

The separate `three_level_jacobian.rs` differentiates populations, line depths, sources, fields, transition rates, and normalized residuals.
The `--cfg analytic_jacobian` compile flag selects this candidate.
Without that flag, the original central-difference calculation remains selected.
Line search, physical equations, solve tolerances, and final qualification remain unchanged.
The candidate rejects nonfinite derivatives and uses the existing population domain checks.

This method avoids repeated exponential calculations for parameter perturbations.
It retains dense derivative arrays, including transition-rate derivatives.
These arrays can increase memory use. No speed or memory improvement is established by component tests.
The candidate is preferable to weaker convergence criteria because it preserves the declared accuracy requirements.
Adoption still requires the declared solution and performance comparisons.

## Derivative evidence

The [prospective protocol and recorded follow-up](JACOBIAN.md) describe both comparisons.
The original raw central-difference test fails; its largest difference is 7.32795752e-7.
Four successive step sizes show approximately quadratic reference error.
The failed source snapshots, logs, and file manifest remain archived.
The follow-up removes that leading reference error by fourth-order extrapolation.
Its tighter 1e-9 criterion passes; the maximum difference is 5.87228044e-11.
Both original step pairs, all sixteen parameter combinations, and every Jacobian element are checked.
Residual comparisons and population derivative normalization also pass.
The [machine-readable derivative record](jacobian-derivative-summary.json) preserves the original failure separately.

Commands:

```sh
/Users/noahs/.cargo/bin/rustc --edition=2021 --cfg analytic_jacobian --test scientific/electron-applicability/three_level_transfer.rs -o /tmp/three-level-jacobian-tests
/tmp/three-level-jacobian-tests --nocapture
/Users/noahs/.cargo/bin/rustc --edition=2021 --test scientific/electron-applicability/three_level_transfer.rs -o /tmp/three-level-default-tests
/tmp/three-level-default-tests
```

The analytic build passes 40 tests. The default build passes 23 tests.
The four native integration tests also pass in 67.810 seconds.
Both repository TypeScript typechecks, build, site checks, and diff checks pass.
The build retains its existing warning about chunks larger than 500 kB.

## Coupled campaign

The runner verifies all three retained raw manifests before new calculations.
It replays 108 baseline, 64 original spatial, and 36 finer spatial inputs.
Every input must remain identical, and every new solve must pass the existing balance checks.
Population and escaped-power comparisons use the declared limits.
The candidate source archive includes all seven Rust dependencies and the compile flag is recorded.
The executable and candidate source identities are checked again at completion.

Candidate source archive: `/Users/noahs/Developer/plasma-private-data/three-level-jacobian-candidate-20261130`.
Executable: `/tmp/three-level-jacobian`.
Raw replay directory: `/Users/noahs/Developer/plasma-private-data/three-level-jacobian-coupled-20261130`.
The runner is `scientific/electron-applicability/check_three_level_jacobian.py`.

The [complete replay](jacobian-summary.json) passes all 208 comparisons.
Verification checks 625 raw manifest entries, all source and executable identities, and all three baseline summary identities.
It also verifies every exact input and recomputes every population and escaped-power comparison.
Maximum absolute population difference is 9.93483074e-13.
Maximum relative escaped-power difference is 2.62390110e-12.
The original spatial failures remain unresolved.
The paired performance study and further spatial refinement remain required.
No persisted-data format, browser calculation, external-data permission, or app admission changes.

The first manual replay verification read the wrong CSV column as escaped power and failed.
The corrected verification selects the `escaped` column by its header and passes.
No campaign data or acceptance threshold changed.
