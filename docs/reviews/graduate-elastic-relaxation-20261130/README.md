# Closed electron–gas temperature relaxation — 30 November 2026

## Result and physical scope

All 81 rows pass the [declared closed-temperature criteria](../../requirements/studies/S-01-ELASTIC-RELAXATION.md).
The largest fine-grid temperature error is 9.430e-7 of the initial temperature difference.
The budget is 0.002 of that difference.
Time-refinement differences decrease; no reported trajectory crosses the common equilibrium.
All energy-ledger checks remain below 1e-12 normalized residual.

Independent 32/64-node Gauss-Legendre quadrature agrees within 8.882e-16 relative across 50 temperature states.
Two adaptive time-solver tolerance settings agree within 5.671e-10 of the initial temperature difference.
The independent solver evolves both energy reservoirs, rather than using the Rust conserved-energy elimination.
These checks verify the conditional temperature equations, not physical discharge applicability.

The calculation holds electron and neutral densities fixed and maintains separate Maxwellian distributions.
It omits ionization, recombination, radiation, walls, mean drift, and applied power.
The supplied cross-section window and finite-recoil angular-convention limitations remain unresolved.
The prescribed density does not establish an actual lithium operating state.
No complete physical cooling time or app admission is claimed.

## Missing evolution and implementation

The preceding study calculated exchange coefficients at fixed temperatures.
It did not test their use in temperature evolution or gas thermal feedback.
In simple terms, heat transferred to the gas changes the temperature difference that drives later transfer.

The new offline Rust driver evolves electron temperature with explicit midpoint integration.
It calculates gas temperature from the conserved sum `r Te + Tg`, where r is electron-to-neutral density ratio.
This uses one independent energy state without separate ledger corrections or temperature clamps.
A step that leaves the positive, monotone temperature domain fails explicitly.
The method therefore exposes excessive steps instead of hiding them in a corrected temperature.
The declared three time resolutions and independent adaptive integration test the actual campaign accuracy.

The common equilibrium temperature is `(r Te_initial + Tg_initial)/(1+r)`.
For initial electron temperature 10 eV and gas temperature 0.0430866663 eV:

- At r = 0.01, the common equilibrium is about 0.14167 eV.
- At r = 1, the common equilibrium is about 5.02154 eV.

These are conservation limits for the closed model, not time-to-equilibrium predictions for a discharge.
A small hot electron population has limited stored energy available to heat a much larger neutral population.
Continued electrical input and inelastic channels can change that balance and require separate closure.

## Reproduction and checks

Build `scientific/electron-applicability/elastic_relaxation.rs` with `rustc --edition=2021 -O`.
Run it with the restricted momentum-transfer CSV path.
Retain its output as `elastic-relaxation.csv` beside the source data.
Run `audit_elastic_relaxation.py` with that restricted directory.
The resulting `elastic-relaxation-evidence.json` records comparisons, controls, and source hashes.
Restricted source-dependent outputs remain under `/Users/noahs/Developer/plasma-private-data/ccc-lithium`.

Build the same Rust driver with `--test`; all 13 imported/new tests pass.
Three new tests cover an analytic constant-rate exponential, oversized-step rejection, zero duration, and invalid inputs.
Five persisted-output controls reject stale schemas, missing/duplicate rows, nonfinite output, and undeclared states.
The rebuilt 180-row thermal-exchange CSV remains byte-identical; its independent auditor also passes.

`npm run typecheck`, `npm run typecheck:infrastructure`, `npm run build`, and `npm run check:site` pass.
`git diff --check` passes.
The build retains its existing large-chunk warning.
No production app behavior, saved learner data, or physical acceptance threshold changed.

## Remaining closure

The closed electron chemistry pilot and this fixed-density thermal reference remain separate conditional models.
Combining their equations requires compatible source data, changing electron inventory, and explicit energy transfer between all included reservoirs.
Distribution applicability, missing cross sections, and electrical boundary conditions remain prerequisites for physical discharge admission.
