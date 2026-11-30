# Surface thermal reference and independent comparison

## Status

The Rust implementation, independent comparison, and declared numerical refinement checks pass.
Physical surface laws and device applicability remain unestablished.
Do not connect these conditional results to the app as validated device predictions.

## Change and reason

The preceding reference holds gas temperature at 500 K.
It exports mixing energy to the prescribed bath.
This reference instead retains mixing energy in gas internal energy.
Feed, wall return, heater input, and wall cooling can change temperature.
The existing particle and momentum step remains shared.
This avoids a second implementation of film depletion and finite-site constraints.

The thermal endpoint solves the conservative internal-energy equation directly.
Numerical momentum dissipation remains a separate account.
It does not become physical gas heat.
Surface binding energy remains in stored energy and signed wall exchange.
See the [declared protocol](../../requirements/studies/S-01-SURFACE-THERMAL.md) for equations and gates.

## Initial evidence

The 864-case campaign completed.
Particle inventories and angular speed match the preceding reference exactly in every row.
Maximum relative atom, momentum, and total-energy residuals are 5.91e-14, 2.98e-14, and 2.81e-14.
Endpoint gas temperatures range from 500.00014 K to 3987.34 K.
The high temperatures are uncapped conditional results.
Temperature-independent rates and prescribed phases cannot establish physical applicability at these temperatures.

All 19 Rust tests pass, including seven new thermal tests.
One initial surface-return test omitted mixing heat from its expected value.
The corrected expectation includes the separately calculated mixing account.
No solver change was needed for that failure.

Reproduce with:

```sh
/Users/noahs/.cargo/bin/rustc --edition=2021 --test scientific/continuous-extraction/surface_thermal.rs -o /tmp/surface-thermal-tests
/tmp/surface-thermal-tests
/Users/noahs/.cargo/bin/rustc --edition=2021 -O scientific/continuous-extraction/surface_thermal.rs -o /tmp/surface-thermal
/tmp/surface-thermal > output/graduate-surface-thermal-20261130/results.csv
```

Raw rows and initial checks are in `output/graduate-surface-thermal-20261130`.
The final evidence record supersedes the initial pending numerical status.
Physical surface laws, local wall moments, discharge coupling, measurements, and human review remain open.

`npm run typecheck`, `npm run typecheck:infrastructure`, `npm run build`, `npm run check:site`, and `git diff --check` passed.
The existing build chunk-size warning remains.
No browser execution path changed.

## Thermal endpoint derivation

Let J be the integrated surface return during one accepted step.
Let Mmix be the integrated physical mixing heat.
Use the new gas inventory G1 and the previous gas inventory G0.
The conservative endpoint equation is:

`C G1 T1 [1 + dt (lambda + a)] + dt H T1`

`= C G0 T0 + dt C F Tfeed + C Twall J + Mmix + dt heater + dt H Twall`.

Every denominator term is nonnegative for the declared domain.
A positive gas inventory and positive thermal inputs give a positive temperature.
The particle solve supplies J with its existing film-availability constraint.
The momentum solve supplies Mmix and its separate numerical dissipation.

The independent reference instead integrates total energy:

`E' = drive + feed heat + heater - drag - outlet energy - surface energy - cooling`.

It recovers temperature from `T = (E - Krot + Es B + Ef M) / (C G)`.
It uses analytic angular momentum and adaptive continuous population trajectories.
It therefore does not reuse the Rust endpoint temperature equation.
Both references still share the declared physical assumptions and constants.
Their agreement cannot establish those assumptions experimentally.


## Independent comparison and convergence

The independent audit passes all declared gates for 864 rows.
The audit uses 288 finest cases and their 512-step comparisons.
It integrates continuous total energy with Radau at two tolerances.
Population trajectories retain their located film growth and depletion events.
Only one population shape remains in analysis memory at a time.

| Check | Maximum | Declared budget |
| --- | --- | --- |
| Finest relative temperature error | 2.133e-5 | 0.01 |
| Last relative temperature refinement | 6.385e-5 | 0.01 |
| Normalized physical energy-flow error | 0.001091 | 0.005 |
| Normalized energy-flow refinement | 0.002845 | 0.005 |
| Reference temperature tolerance variation | 9.378e-9 | 1e-6 |
| Reference energy-flow tolerance variation | 1.559e-12 | 1e-7 |
| Finest numerical dissipation / drive energy | 0.0003941 | 0.01 |

The audit recomputes atom and energy residuals from exported states and accounts.
It checks every particle inventory and angular speed against the preceding campaign.
All 864 comparisons are exact.
The preceding isothermal executable also reproduces its saved CSV byte for byte.

The audit rejects duplicate rows, missing rows, and a stale pre-thermal schema.
Separate loader checks reject zero temperature, nonfinite temperature, excess bound inventory, and negative film inventory.

Run the independent comparison with:

```sh
/Users/noahs/Developer/salamander-env/envs/moose/bin/python scientific/continuous-extraction/audit_surface_thermal.py
```

The final `evidence.json` contains individual comparisons, budgets, and source/input hashes.
The `audit.log` retains execution progress and the result.
The older `initial-checks.json` records the preceding partial check only.
It does not supersede final evidence.

## Remaining physical work

These tests establish numerical agreement for the declared equations.
They do not establish thermodynamic consistency of the synthetic capture and release laws.
The next physical work must connect surface fluxes, temperature, coverage, and applicable published measurements.
The highest temperatures require a separate regime assessment before interpretation.
Local wall velocity moments, isotope-dependent exchange, discharge closure, and actual outlet geometry remain unresolved.
No app model or default changed.
