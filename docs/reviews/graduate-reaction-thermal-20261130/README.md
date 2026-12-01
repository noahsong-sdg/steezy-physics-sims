# Coupled charge and heavy thermal reference

**Date:** 30 November 2026.\
**Decision:** Numerical criteria pass for the declared conditional model. Physical discharge acceptance remains open.

## Missing coupling and cause

The earlier charge pilot evolves electron number and electron-plus-potential energy.
The earlier thermal pilot exchanges heat at fixed electron and neutral densities.
They could not describe one consistent evolving inventory and energy balance.
In simple terms, ionization changes both the electron count and the energy available to heat each electron.
Heat transfer also changes the gas temperature that drives later transfer.

The new offline Rust driver reuses the existing chemistry and elastic-exchange kernels.
It gives crate-local access to the required chemistry functions without changing their arithmetic.
It tracks electron-plus-potential energy and heavy-particle thermal energy separately.
Opposite elastic transfers link these reservoirs.
The total energy changes only through prescribed heating and emitted radiation.

## Equations and numerical method

For mean charge m, ground-state potential energy P, and temperatures in eV, define:

`Ue = 1.5 m Te + P`, `Uh = 1.5 Th`.

These energies are per lithium nucleus.
Use `dUe/dt = H - R - Q` and `dUh/dt = Q`.
The elastic transfer is `Q = ne f0 K(Te,Th)`.
Here f0 is neutral fraction and K is the retained finite-window Maxwellian exchange coefficient.
All lithium nuclei remain present when charge changes, so the heavy heat capacity stays fixed.
The common heavy temperature assumes rapid equilibration among heavy species; this study does not verify that assumption.

Freeze reaction coefficients and elastic transfer at each old state.
Use the existing implicit charge step and new-population radiation.
Update both energy reservoirs, then recover temperatures from the new state.
This method is first order and rejects invalid states without corrections.
It preserves potential-energy accounting without depositing ionization energy twice.
Reusing tested kernels makes the coupling review smaller than a new nonlinear solver or duplicate chemistry implementation.
Its independent time comparison checks whether this simpler method meets the declared numerical budgets.

The [protocol](../../requirements/studies/S-01-REACTION-THERMAL.md) was committed as `5b2cac0e` before execution.
The [ADF11 specification](https://open.adas.ac.uk/man/appxa-11.pdf) defines the atomic coefficient grids and storage.
The existing parser and declared logarithmic interpolation remain unchanged.
Interpolation checks do not establish physical interpolation accuracy.

## Campaign and independent comparison

The campaign has 24 initial-state, heating, and duration combinations.
Three time resolutions give 72 coupled rows.
An additional 24 finest-grid rows disable elastic exchange.
Those controls match the existing chemistry algorithm within the declared limit.
The rebuilt original 162-row chemistry CSV remains byte-identical to the retained output.

The independent reference evolves four charge fractions and both energy reservoirs with adaptive DOP853 integration.
It uses separate SciPy table interpolation and Gauss-Legendre elastic quadrature.
The Rust driver uses frozen-coefficient charge steps and segment-wise Simpson quadrature.
All 96 rows pass their declared criteria.

| Finest output | Largest error against independent reference | Budget |
| --- | --- | --- |
| Electron temperature, relative | 2.5518e-4 | 1e-3 |
| Heavy temperature, relative | 9.2059e-8 | 1e-3 |
| Electron density, relative | 1.5309e-4 | 1e-3 |
| Charge fraction, absolute | 2.5636e-5 | 1e-4 |

Time-refinement differences decrease within the declared numerical allowance.
Inventory and combined-energy residuals remain below 1e-10 throughout the recorded runs.
Independent adaptive-reference refinement differs by at most 1.328e-8 on the declared output scales.
Initial-state 32/64-node quadrature differs by at most 3.331e-16 relative.
These are numerical comparison errors, not measured physical uncertainty.

The Rust campaign took 10.724 seconds and recorded peak RSS of 1,933,312 bytes.
These figures exclude compilation and independent audit cost.
No speedup against an equivalent Python algorithm is claimed.
The Python reference uses a different time method for verification.

## Evidence, reproduction, and checks

The [public summary](../../../output/graduate-reaction-thermal-20261130/evidence-summary.json) records private evidence identities and numerical-check summaries.
Restricted tables, state-dependent outputs, and binaries remain outside Git and the app.
They are under `/Users/noahs/Developer/plasma-private-data/open-adas/reaction-thermal-20261130`.
The elastic source remains under the adjacent `ccc-lithium` directory.
The launcher verifies retained atomic and elastic source identities before execution.
It rejects an existing output directory.
The auditor rejects stale schemas, missing/duplicate rows, nonfinite output, and undeclared settings.

Run `run_reaction_thermal.py` with atomic, elastic, and new private output directories.
Then run `audit_reaction_thermal.py` with the same directories.
Use `/Users/noahs/Developer/salamander-env/envs/moose/bin/python` for both commands.
The launcher builds the numerical driver with `/Users/noahs/.cargo/bin/rustc --edition=2021 -O`.

Checks completed:

- Build `lithium_two_temperature.rs` with `--test`, then execute it: 31 tests pass, including four new coupling controls.
- Independent campaign audit: 96 rows pass; five malformed persisted-output controls reject their inputs.
- Rebuild and run the original `lithium_closed.rs`: retained 162-row output remains byte-identical.
- `npm run typecheck`: pass.
- `npm run typecheck:infrastructure`: pass.
- `npm run build`: pass, with the existing large JavaScript chunk warning.
- `npm run check:site`: pass.
- `git diff --check`: pass.

## Physical and acceptance limits

The combined model retains assumed Maxwellian electrons and eliminated excited populations.
The elastic energy range and angular/data applicability remain incomplete.
It omits electron–ion heat exchange, walls, flow, electrical closure, and a solved heavy-species temperature distribution.
Prescribed heating is not a calculated discharge power.
Numerical success cannot establish physical compatibility of these inputs for a real device.

This adds bounded evidence for S-01.03 and numerical verification under G-05.
It does not establish discharge closure, extraction performance, experimental agreement, graduate-project acceptance, or app admission.
