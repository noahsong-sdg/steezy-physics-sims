# Coupled lithium charge and electron-energy pilot

## Problem and model

The earlier reaction solver prescribes electron density and temperature.
Its energy ledger cannot predict changes in either quantity.
The new Rust pilot couples charge populations, quasineutrality, and electron thermal energy in a uniform closed volume.

Let `m = sum(z f[z])` be the mean charge per lithium nucleus.
Quasineutrality gives `ne = nLi m` when lithium supplies all free electrons.
The energy per lithium nucleus in eV is `U = 1.5 m Te + potential(f)`.
The potential term uses cumulative ground-state ionization energies.
The energy equation is `dU/dt = H - R`, with prescribed heating H and emitted radiation R.
After each charge step, recover `Te = (U - potential(f))/(1.5 m)`.
This denominator accounts for changes in electron number.

The model uses the synthetic separation scenario's total nuclear density.
Its reference neutral pressure is 10 Pa at 500 K, with reference ion fraction 0.01.
Total nuclear density is fixed. Pressure is not fixed during the calculation.
No feed, extraction, or particle loss crosses the volume boundary.
The ion and neutral thermal energies are outside this reduced energy equation.
Electron–heavy-particle energy exchange is omitted.

## Numerical method and boundaries

Interpolate logarithmic ADF11 coefficients bilinearly in logarithmic electron density and temperature.
The [ADF11 format](https://open.adas.ac.uk/man/appxa-11.pdf) defines the logarithmic grids and coefficient storage.
This interpolation rule is a declared numerical choice, not a physical error bound or the ADAS production interpolator.
The command rejects states outside the supplied tables. It does not extrapolate or clamp the physical state.

Freeze coefficients at each old state and solve the conservative implicit charge step.
Integrate radiation with the new populations and frozen coefficients.
Update total energy and recover the new electron temperature.
The coupling is first order in time; it is not a fully implicit nonlinear solve.
It keeps the existing verified reaction step and permits a direct refinement check.
The pilot does not require a larger nonlinear framework before this method fails a demonstrated requirement.

The calculation assumes Maxwellian electrons, quasi-static eliminated excited populations, ground-state potential storage, and escaping photons.
Its use of effective coefficients does not establish these assumptions for a separation device.
The [reaction-energy review](../graduate-lithium-energy-20261129/README.md) describes the source and energy definitions.

## Declared campaign and result

Use initial electron temperatures 1, 5, and 20 eV and singly ionized fractions 0.01 and 0.1.
All other lithium starts neutral.
Heating is 0, 1, or 2 times each initial state's radiation loss.
These heating levels are synthetic forcing cases; they do not represent a calculated discharge power.
Use three durations relative to the declared initial energy timescale.
Each of the 54 cases uses 512, 1,024, and 2,048 steps.
All 162 runs completed inside the tabulated domain.

A separate Python calculation uses SciPy grid interpolation and an adaptive DOP853 ODE solver.
It evolves the charge equations and total energy continuously, without reusing Rust's time step.
A second adaptive tolerance checks the reference calculation.

| Steps | Maximum relative Te error | Maximum relative ne error | Maximum absolute fraction error |
| --- | ---: | ---: | ---: |
| 512 | 0.109943% | 0.0688668% | 1.03629e-4 |
| 1,024 | 0.0549811% | 0.0344514% | 5.18400e-5 |
| 2,048 | 0.0274938% | 0.0172308% | 2.59262e-5 |

All finest cases pass the declared 0.1% temperature/density and 1e-4 fraction criteria.
All errors decrease within the declared numerical-indifference rule.
Maximum reference-refinement difference is 4.45e-9 in the checked relative/absolute output scales.
Maximum inventory residual is 4.95e-14. Maximum total-energy residual is 5.75e-15.
Both pass their 1e-10 criteria.

The Rust test binary reports 17 passing tests, including duplicated inherited tests through two module paths.
New tests cover all synthetic interpolation corners, cell interiors, domain exits, charge weighting, and thermal-energy recovery.
A passing energy identity alone does not establish accurate temperature; the independent ODE comparison supplies that separate numerical check.

## Evidence and reproduction

The [OPEN-ADAS terms](https://open.adas.ac.uk/terms-and-conditions) restrict redistribution and website incorporation.
Restricted data and numerical outputs remain in `/Users/noahs/Developer/plasma-private-data/open-adas`.
Local evidence includes `lithium-closed.csv`, `audit-closed.py`, and `closed-evidence.json`.
The audit verifies the retained source hashes before analysis.

From the repository root, run:

```sh
/Users/noahs/.cargo/bin/rustc --edition=2021 --test scientific/electron-applicability/lithium_closed.rs -o /tmp/lithium-closed-tests
/tmp/lithium-closed-tests
/Users/noahs/.cargo/bin/rustc --edition=2021 -O scientific/electron-applicability/lithium_closed.rs -o /tmp/lithium-closed
/tmp/lithium-closed /Users/noahs/Developer/plasma-private-data/open-adas/acd96_li.dat /Users/noahs/Developer/plasma-private-data/open-adas/scd96_li.dat /Users/noahs/Developer/plasma-private-data/open-adas/plt96_li.dat /Users/noahs/Developer/plasma-private-data/open-adas/prb96_li.dat > /Users/noahs/Developer/plasma-private-data/open-adas/lithium-closed.csv
/Users/noahs/Developer/salamander-env/envs/moose/bin/python /Users/noahs/Developer/plasma-private-data/open-adas/audit-closed.py
```

## Remaining scope

Wall fluxes, electrical power delivery, spatial transport, and heavy-particle energy exchange remain open.
The short synthetic runs do not establish steady discharge, long-time stability, or physical interpolation accuracy.
No measurement validates these device assumptions. No new result enters the app.

## Repository checks

`npm run typecheck`, `npm run typecheck:infrastructure`, `npm run build`, and `npm run check:site` passed.
`git diff --check` passed. The existing bundle-size warning remains.
This offline pilot does not change browser behavior. No browser runtime check was run.

## Subsequent physical applicability screen

The [electron-timescale review](../graduate-electron-regime-20261129/README.md) identifies an unresolved Maxwellian-rate assumption.
Passing numerical checks in this report does not resolve that physical issue.
