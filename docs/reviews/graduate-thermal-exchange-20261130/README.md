# Finite-temperature elastic exchange — 30 November 2026

## Result and physical scope

All 180 rows pass the [declared criteria](../../requirements/studies/S-01-THERMAL-EXCHANGE-WINDOW.md).
Maximum independent relative difference is 3.420e-14; maximum medium-to-fine change is 4.959e-13.
Both remain below the 1e-6 budgets.
The constant momentum-transfer-frequency control agrees within 1.599e-14 relative.
Equal electron and gas temperatures give exactly zero exchange.
All other cases transfer energy from the warmer species to the colder species.

The model assumes independent Maxwellian distributions with zero relative mean velocity.
It does not solve their kinetic evolution or show that Maxwellian distributions remain applicable.
The finite-mass relation uses center-of-mass momentum-transfer angles.
The supplied CCC angle convention remains unqualified for finite recoil; its physical use retains that approximation.
The 0.05–15 eV energy window remains incomplete at higher electron temperatures.
No complete cooling law, discharge closure, or app integration is admitted.

## Missing mechanism and implementation

The preceding calculation assumes stationary targets and calculates only electron cooling.
It cannot describe thermal back-transfer or equal-temperature equilibrium.
In simple terms, warm gas can also heat electrons.
A cooling-only term cannot represent that exchange.

The new offline Rust entry point averages conservative recoil over two Maxwellian velocity distributions.
Their relative velocity has temperature parameter Tr = Te + (m/M) Tg in the stationary-target incident-energy coordinate.
The net coefficient includes the temperature difference and finite-mass recoil factor.
The [protocol](../../requirements/studies/S-01-THERMAL-EXCHANGE-WINDOW.md) gives the conditional Gaussian derivation and units.
[Banks (1966), Section II](https://ntrs.nasa.gov/api/citations/19660020172/downloads/19660020172.pdf) provides the general Maxwellian energy-transfer framework.
This source supports the framework, not lithium input data or separator validation.

The new function reuses verified table interpolation and cold-target integration.
It preserves the previous cold-target entry point and campaign output.
This avoids a separate interpolator or an unverified kinetic solver.
The numerical auditor instead integrates over relative speed and uses the conditional center-velocity relation directly.
A constant-frequency analytic control also checks the temperature and recoil factors.
The heavy species receives the opposite power by the declared elastic energy ledger.
No coupled temperature-time integration is claimed by this coefficient study.

The gas test temperature of 20 eV is a mathematical stress case.
It is not an admitted neutral-lithium operating condition.
Drift heating, inelastic transfer, charged-particle collisions, and physical electron-distribution checks remain open.

## Checks and reproduction

Build `scientific/electron-applicability/thermal_exchange.rs` with `rustc --edition=2021 -O`.
Run it with the restricted momentum-transfer CSV path and retain output as `thermal-exchange.csv` beside the source.
Run `audit_thermal_exchange.py` with the restricted directory and executable paths.
Its `thermal-exchange-evidence.json` records all comparisons, source hashes, and controls.
Restricted coefficients remain under `/Users/noahs/Developer/plasma-private-data/ccc-lithium`.

Build the same Rust driver with `--test`; all ten imported/new tests pass.
Two new tests cover equilibrium, sign, the cold limit, invalid temperatures, and invalid counts at equilibrium.
Five malformed-output controls reject stale schemas, incomplete or duplicate cases, nonfinite results, and undeclared states.
The rebuilt cold-target CSV remains byte-identical to its retained campaign.
The cold-target auditor also passes all 36 rows and five malformed-output controls.

`npm run typecheck`, `npm run typecheck:infrastructure`, `npm run build`, and `npm run check:site` pass.
`git diff --check` passes.
The build retains its existing large-chunk warning.
No production app behavior or learner data changed.
