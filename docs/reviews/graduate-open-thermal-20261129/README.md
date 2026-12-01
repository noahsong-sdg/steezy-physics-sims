# Open neutral temperature evolution

## Missing connection and change

The previous open neutral reference keeps temperature at 500 K through a calculated bath heat.
It therefore cannot predict how heating changes rotation and collection together.
The closed app thermal model includes redistribution work but has no open feed/removal energy terms.
Copying its temperature update alone would omit energy carried by those particles.

The new Rust reference evolves uniform neutral temperature with the existing open species and momentum equations.
It includes feed energy, outlet energy, exported drag heat, a heater, and wall heat exchange.
Its [protocol](../../requirements/studies/S-01-OPEN-THERMAL.md) fixes the cases and acceptance criteria before execution.
This is an offline neutral reference. It does not enter live app results.

The existing isothermal step now accepts an explicit gas-temperature parameter.
Its scalar rotation solve and species transport are reused without changing their numerical method.
The prior 27-row isothermal CSV remains byte-for-byte identical at 500 K.
The shared configuration validation also applies to the new thermal entry point.
This avoids separate transport implementations and prevents invalid base inputs from bypassing their domain checks.

## Energy equation and numerical method

The total modeled energy is `E = 3NkT/2 + L²/(2I)`.
It includes neutral thermal and bulk rotational energies.
The continuous balance is:

`dE/dt = torque Ω + E_feed_rate - λE - drag I Ω² + P_heater - H(T-T_wall)`.

The source creates distributed particles with their stated internal and rotational energies.
It is not a hydraulic inlet with pressure-work or enthalpy boundary conditions.
The feed is at 500 K and has zero angular speed in the campaign.
Drag exports mechanical heat outside the gas, as in the preceding reference.
The heater is a specified source; it is not inferred electrical or electron heating.

The thermal step solves a scalar endpoint temperature equation.
At each trial temperature, the existing step solves the consistent endpoint rotation and radial distributions.
The old-temperature correction converts its isothermal bath result into the open thermal residual:

`Q_iso(T_new) + (3kN_old/2)(T_new-T_old) - dt[P_heater-H(T_new-T_wall)] = 0`.

A bracketed secant method with bisection for inadmissible secant steps retains a positive temperature bracket.
No clipping or renormalization supplies a missing root.
The energy-residual tolerance is 1e-14 of the stated positive step-energy scale.
The nested momentum residual retains its 1e-12 criterion.

The exact discrete total-energy ledger includes `D_num = I_old(Ω_new-Ω_old)²/2`.
This is mechanical numerical dissipation from backward Euler.
It remains separate from gas heating and wall heat removal.
An energy ledger alone cannot establish the physical accuracy of its source or closure assumptions.

## Results

All 30 declared cases completed.
Space refinement uses 32, 64, and 128 cells at 2,048 steps.
Time refinement uses 512, 1,024, and 2,048 steps at 128 cells.
The table gives the finest endpoints after five residence times.
Heater factor one supplies `C0 × 50 K/s`, where `C0 = 3k/2` per reference inventory.
Wall conductance is `C0/(2 s)` and wall temperature is 500 K.

| Residence time, s | Heater factor | Temperature, K | Rotation, rad/s | Product light fraction | Integrated light recovery | Product rate |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| 0.05 | 0 | 501.103 | 769.061 | 0.0759095 | 0.416446 | 9.99062 |
| 0.05 | 1 | 503.528 | 769.063 | 0.0759095 | 0.416447 | 9.99066 |
| 0.5 | 0 | 527.849 | 4,127.50 | 0.0763696 | 0.403104 | 0.955638 |
| 0.5 | 1 | 547.837 | 4,131.61 | 0.0763527 | 0.403536 | 0.957169 |
| 5 | 0 | 531.200 | 7,070.71 | 0.0775163 | 0.367661 | 0.0861101 |
| 5 | 1 | 602.903 | 7,132.81 | 0.0773306 | 0.372505 | 0.0875300 |

Product rate uses reference inventories per second, not apparatus atoms per second.
Recovery uses product light divided by initial plus injected light.
The zero-heater gas can warm through the mechanical mixing and radial redistribution terms.
At the longest residence time, extra heating raises rotation but lowers product purity.
Heating reduces outward concentration and inertia under this model, permitting higher speed at the same angular momentum.
The separation parameter depends on Ω²/T, so higher speed alone does not establish stronger separation.
The diffusivity remains fixed; no material-data claim supports its temperature independence.

## Numerical evidence

| Check | Largest relative result | Declared limit |
| --- | ---: | ---: |
| Species balance | 1.65e-14 | 1e-10 |
| Momentum balance | 1.27e-14 | 1e-10 |
| Total-energy ledger | 2.41e-14 | 1e-10 |
| Finest separate spatial change | 1.35e-5 | 0.01 |
| Finest separate temporal change | 3.05e-5 | 0.01 |
| Independent continuous-time output difference | 3.03e-5 | 0.01 |
| Independent tolerance refinement | 1.57e-8 | 1e-5 |
| Finest numerical dissipation / drive work | 1.49e-4 | 0.01 |

The independent Python/SciPy reference assembles conservative face fluxes separately.
It uses analytic continuous angular momentum and stiff BDF integration of populations and total energy.
Temperature follows from total energy minus rotational energy, not from the Rust temperature residual.
This tests both the temperature equation and its coupling to transport through a different calculation path.
Additional drive-work and wall-energy comparisons differ by at most 1.48e-4 relative.
The comparison shares the declared physical assumptions; it does not validate them experimentally.

Fifteen Rust test executions pass, including ten inherited transport and momentum tests.
New tests cover thermal equilibrium, analytic closed heating, analytic colder-feed cooling, and invalid thermal/base inputs.
Closed tests have no outlet; an outlet purity is undefined there and is not interpreted.

## Reproduction and remaining requirements

Run from the repository root:

```sh
/Users/noahs/.cargo/bin/rustc --edition=2021 --test scientific/continuous-extraction/thermal.rs -o /tmp/open-thermal-tests
/tmp/open-thermal-tests
/Users/noahs/.cargo/bin/rustc --edition=2021 -O scientific/continuous-extraction/thermal.rs -o /tmp/open-thermal
/tmp/open-thermal > output/graduate-open-thermal-20261129/results.csv
/Users/noahs/Developer/salamander-env/envs/moose/bin/python scientific/continuous-extraction/audit_thermal.py
```

Results, source hashes, tests, analysis, environment versions, and preserved-reference hashes are in `output/graduate-open-thermal-20261129`.
This establishes numerical evidence for a conditional open neutral energy model.
It does not close electron heating, ion-neutral drive, ionization, local temperature gradients, axial flow, or actual wall heat transfer.
A physical flow inlet also requires appropriate pressure-work and momentum boundary conditions.
Discharge coupling, uncertainty, product-assay validation, and independent human review remain open.

## Repository checks

`npm run typecheck`, `npm run typecheck:infrastructure`, `npm run build`, and `npm run check:site` passed.
`git diff --check` passed. The existing build chunk-size warning remains.
This offline reference changes no browser execution path; no browser test was needed.
