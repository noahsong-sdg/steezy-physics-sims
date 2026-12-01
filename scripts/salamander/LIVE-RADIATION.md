# Live fixed-source radiation heating

Date: 2026-11-27

Select Target → Settings → Radiation heating, then copper or stainless steel 316.
The option uses the verified 100 keV, 10 mA, 0.01 m², fully loaded 1e21/m² film source.
It runs for 10 s, then cools for 5 s. Thermal and closed-target coefficients are locked to the recorded case.
Both materials use the same example thermal coefficients. This is not a measured comparison of their thermal performance.

## Problem and fix

The live controller counted produced neutron energy but supplied no returning nuclear heat to conduction.
Technically, its forcing array contained only charged-particle deposition and transmitted beam power.
In simple terms, radiation could leave the source calculation but could not heat the target again.

The controller now adds the resolved native cell-integrated radiation power to the thermal forcing.
Interval overlap transfers power conservatively to the graded conduction mesh.
Dividing by illuminated area gives the integrated W/m² required by that solver.
This reuses the verified conduction path and avoids a second thermal solver.

Native deposition can include secondary reaction energy. Subtracting it from born neutron energy would imply an unsupported escape balance.
The result therefore retains two explicit ledgers: primary deposition plus born neutron energy closes the primary-source balance;
primary plus transported deposition closes the thermal balance. `depositedJ` is their combined thermal input.
`primaryDepositedJ` and `transportDepositedJ` identify its parts. The full radiation escape and secondary reaction-Q balance remains open.

The profile is a cold fixed-source response. It is not a transport solve at each thermal step.
The implementation rejects different physical source or thermal coefficients and source drift above 1e-6.
Measured maximum drift in both qualified runs was 3.09911e-8.
The locked preset preserves exact coefficients that logarithmic sliders cannot always represent.
This narrow domain is preferable to an unverified scaling law for different sources or geometries.
Configurations without the new option retain radiation-off behavior. Invalid saved options fail explicitly.

## Evidence

| Check | Copper | Stainless steel 316 |
| --- | ---: | ---: |
| Live controller versus combined-heating MOOSE | 0.368110 mK | 0.368110 mK |
| Difference plus native discretization and source sensitivity | 0.446529 mK | 0.446583 mK |
| Transport deposition over 10 s | 0.00183456 J | 0.00211398 J |
| Time refinement, relative tolerance 1e-7 → 1e-8 | 0.713239 mK | 0.713241 mK |
| Backing refinement, 16 → 32 cells | 0.972300 mK | 0.972300 mK |
| Backing refinement, 32 → 64 cells | 0.244011 mK | 0.244011 mK |

The accepted setting uses 8 film cells, 64 graded backing cells and relative/absolute tolerances of 1e-8.
Checks cover the union of accepted half steps and native reference times, including startup and shutdown.
All sampled primary and thermal residuals remain below 1e-6 J.
The original physical source and native thermal code match the retained native evidence.
No additional Monte Carlo histories were needed for this connection.

Film neutron heating is resolved. The secondary film spatial field remains unresolved;
its conditional temperature sensitivity bound is included in the budget.
Heating is prompt and stops at beam shutoff. Activation, delayed heating, temperature feedback into transport,
physical energy-angle correlations and complete plant physics remain outside this qualification.
The later [activation diagnostic study](ACTIVATION-STATUS.md) adds native leakage and decay-photon measurements.
Its activation coverage does not yet qualify delayed thermal results for the app.

## Reproduction

Run from the app root. For each backing, replace BACKING with copper or stainless316:

```sh
./node_modules/.bin/tsx scripts/salamander/check-controller.ts /Users/noahs/Developer/fusion-framework-benchmark/film-thermal 16,32,64 1e-8 1e-8 BACKING
./node_modules/.bin/tsx scripts/salamander/check-controller.ts /Users/noahs/Developer/fusion-framework-benchmark/film-thermal 32 1e-7 1e-8 BACKING
/Users/noahs/Developer/salamander-env/envs/moose/bin/python scripts/salamander/verify_live_radiation.py
```

The driver retains failed coarse accuracy controls and can return nonzero for them.
The verifier checks current code and dataset hashes, original source identity, refinement, finest temperature budget,
power transfer, source drift, atom conservation and both energy ledgers. It returns zero for the accepted cases.
Evidence: `/Users/noahs/Developer/fusion-framework-benchmark/film-thermal/live-radiation-verification.json`.

The older `verify_controller.py` and `export-reference.py` describe the historical primary-only controller publication.
Their current-code hash checks correctly reject those older controller runs after this implementation changed.
Do not rewrite historical hashes to bypass that check. Use the live verifier for this revision.

## Application checks

The following checks passed for this revision:

```sh
./node_modules/.bin/tsx --test tests/target-isotopes.test.ts tests/target-radiation.test.ts tests/coupled-target.test.ts tests/target-conduction.test.ts tests/coupled-target-adversarial-v35.test.ts tests/coupled-identity-v43.test.ts tests/surface-state.test.ts tests/worker.test.ts
./node_modules/.bin/tsx --test tests/beam-target-reference-ui.test.ts tests/marathon-integration-v35.test.ts tests/reference-controls-v43.test.ts tests/marathon35-ui.test.ts
/Users/noahs/Developer/salamander-env/envs/moose/bin/python -m unittest discover -s scripts/salamander -v
npm run typecheck
npm run build
git diff --check
```

The suites passed 59 core tests, 25 UI/integration tests and five Python tests.
They cover conservative remapping, separate energy balances, both backing cases, beam shutoff,
unsupported sources and stale selections, exact locked coefficients and restoration of ordinary settings.
The build retains its large-chunk warning.
Browser verification uses `npm run test:browser -- e2e/salamander-reference.spec.ts`.
All four desktop/phone checks passed in 4.6 minutes. Each live check runs both material cases through the actual worker.
It checks exported coefficients, source drift, deposited energy and both balances, then changes beam energy and checks rejection.
The recorded-reference checks cover both material choices, chart visibility and keyboard inspection.
Logs are `live-core-tests.log`, `live-ui-tests.log`, `live-browser.log` and `live-verification.log` in the evidence directory.
