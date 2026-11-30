# Surface thermal reference: initial implementation

## Status

The Rust implementation and initial account checks pass.
Independent continuous-time comparison and refinement acceptance remain pending.
Do not connect these results to the app yet.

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
Independent energy integration, reference tolerance checks, and declared refinement checks remain required.
Physical surface laws, local wall moments, discharge coupling, measurements, and human review remain open.

`npm run typecheck`, `npm run typecheck:infrastructure`, `npm run build`, `npm run check:site`, and `git diff --check` passed.
The existing build chunk-size warning remains.
No browser execution path changed.
