# Electron elastic cooling window — 30 November 2026

## Result and physical limit

All 36 rows pass the [declared cold-target criteria](../../requirements/studies/S-01-ELASTIC-COOLING-WINDOW.md).
Maximum finest-grid independent relative error is 3.309e-14.
Maximum medium-to-fine relative change is 4.959e-13.
The constant-cross-section analytic control differs by at most 1.580e-7, below the 1e-6 budget.
Eight imported/new Rust tests pass, including two new cooling tests.
All five malformed persisted-output controls are rejected.

The calculation assumes Maxwellian electrons and stationary lithium-7 targets.
It uses the leading-order heavy-mass recoil relation from Equation 6 of
[Ortega et al. (2018)](https://journals.iucr.org/s/issues/2018/03/00/ve5074/index.html).
This published relation supports the approximation, not lithium cross-section validation or separator applicability.
The calculation integrates only the supplied 0.05–15 eV momentum-transfer window.
It neither renormalizes the distribution nor extrapolates missing data.

| Assumed electron temperature | Number fraction inside window | Energy fraction inside window | Constant-cross-section cooling-weight fraction |
| --- | --- | --- | --- |
| 0.5 eV | 97.76% | 99.91% | 99.98% |
| 1 eV | 99.18% | 99.98% | 99.99% |
| 2 eV | 99.53% | 98.96% | 97.97% |
| 5 eV | 88.76% | 69.38% | 57.68% |
| 10 eV | 60.81% | 30.00% | 19.12% |
| 20 eV | 31.76% | 8.69% | 4.05% |

These fractions follow from incomplete-gamma integrals of the assumed distribution.
They do not depend on restricted cross-section values.
The final column is a constant-cross-section diagnostic, not the fraction of actual lithium cooling resolved.
Unknown cross sections outside the window prevent a bound on missing cooling.
High number coverage alone does not establish energy-loss completeness.

## Missing term and implementation

The closed electron pilot includes electron kinetic energy, ionization energy, prescribed heating, and radiation.
It omits elastic recoil heating of heavy particles.
The separate conductivity calculation does not determine that energy transfer.
In simple terms, electron deflection and gas heating are different outputs.

The new offline Rust driver integrates the cold-target recoil coefficient with the existing table parser and interpolation.
Its coefficient has units eV m3/s; multiply by elementary charge and electron/neutral densities for W/m3.
The Python auditor uses independent adaptive quadrature and an incomplete-gamma constant-cross-section control.
The existing source-chain checks now form a shared read-only table verifier.
This avoids duplicate parsing rules and avoids writing tensor evidence during future cooling audits.
The first combined audit also revalidated and refreshed the existing tensor evidence; its numerical results did not change.

This bounded calculation exposes the missing-data problem before discharge coupling.
It does not invent a full cooling law from a partial table.
Cold targets exclude thermal back-transfer and detailed balance at finite gas temperature.
Electron distributions, inelastic channels, charged-particle collisions, and electrical boundaries remain separate requirements.
No app integration or physical discharge admission occurs.

## Reproduction and evidence

Build `scientific/electron-applicability/elastic_cooling.rs` with `rustc --edition=2021 -O`.
Run the executable with the existing restricted `momentum_transfer.csv` path.
Retain output as `elastic-cooling.csv` beside the source data.
Run `audit_elastic_cooling.py` with the restricted directory and executable path.
The auditor verifies the retained raw response hash and its parsed table before comparison.
The output `elastic-cooling-evidence.json` contains comparisons, hashes, and window diagnostics.
Restricted numerical coefficients remain under `/Users/noahs/Developer/plasma-private-data/ccc-lithium`.

Build the Rust driver with `--test`; all eight tests pass.
The original tensor auditor also passes all 108 retained rows and four malformed-output controls after shared-verifier extraction.
A rebuilt tensor CSV matches the retained tensor CSV byte-for-byte.

## Repository checks

`npm run typecheck`, `npm run typecheck:infrastructure`, `npm run build`, and `npm run check:site` pass.
`git diff --check` passes.
The build retains its existing large-chunk warning.

## Next requirement

Obtain applicable cross sections over the energy range that contributes to the intended cooling and inelastic observables.
Assess electron-distribution shape and finite-temperature recoil before using these coefficients in the closed discharge pilot.
Retain the missing energy range explicitly if suitable data remain unavailable.
