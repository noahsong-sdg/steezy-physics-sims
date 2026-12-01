# Conditional operating-inventory wall comparison

## Decision

All 432 rows pass the declared numerical checks.
The largest gas-inventory difference between the two laws is 1.327% of initial total atoms.
However, 60 of 144 fine endpoints exceed the bulk Kn review trigger of 0.1.
The maximum endpoint Kn is about 149.
The fixed Maxwellian gas assumption therefore needs a kinetic applicability assessment before physical coupling.
Do not infer physical validity from the passing energy account.

## Problem and execution path

The previous campaign used inventories near phase equilibrium in a reference box.
It did not represent the earlier conditional 10 Pa separator inventory or its cylinder area-to-volume ratio.
In simple terms, a pressure-law sensitivity near equilibrium need not dominate at a much larger initial gas density.

The new campaign fixes number density at the earlier 10 Pa, 500 K reference.
It uses a 0.12 m radius, 0.8 m long cylinder, including both end faces in the capture area.
Initial gas pressure is `10 Tg/500 Pa`, not a fixed 10 Pa at every gas temperature.
Both laws use identical physical initial counts and elapsed seconds.
The film initially contains zero or 10% of initial gas atoms.
These are scenarios, not measured film thicknesses.

`wall_operating_inventory.rs` reuses the existing paired solver and its phase-energy step.
It rescales the atom count with volume and capture frequency with area/volume.
Those are separate geometric factors.
The old sensitivity CSV remains byte-identical after the required crate-visibility changes.
This avoids a second transport or energy solver and preserves prior behavior.

## Physical scope and source evidence

This is a closed, prescribed-temperature cylinder with no feed, product outlet, rotation, or discharge.
The surface exchange probabilities remain assumed, and the mass remains the existing 7 u approximation.
It is not an admitted company operating point.

The [Bouledroua transport paper](https://www.jspf.or.jp/JPFRS/PDF/Vol7/jpfr2006_07-217.pdf) supplies a dilute monatomic lithium viscosity fit over 100–3000 K.
The diagnostic uses `mu = 3.14e-8 T^0.863 Pa s`.
The [Sharipov and Seleznev review](https://srd.nist.gov/jpcrdreprint/1.556019.pdf), Eq. 2.3, defines the viscosity-based mean-free-path convention.
Use `lambda_mu = (mu/p) sqrt(pi kB T/(2m))` and `Kn = lambda_mu/0.12 m`.
These are bulk screening proxies, not measured local collision distances or isotope-specific transport data.
The 0.1 trigger requests review; it is not a universal dividing line between valid and invalid models.
Small bulk Kn also cannot establish uniform temperature or a Maxwellian distribution near an absorbing wall.

## Results and engineering implication

For a 500 K gas and wall, no initial film, exchange probability 1, and scaled duration 10:

| Output | Original law | Caloric atomic candidate |
| --- | --- | --- |
| Initial gas pressure (Pa) | 10 | 10 |
| Final gas pressure (Pa) | 4.65879e-4 | 4.66238e-4 |
| Initial bulk Kn | 0.005394 | 0.005394 |
| Final bulk Kn | 115.77 | 115.68 |
| Integrated wall-bath heat (J) | 13.304822 | 13.304822 |

The law-choice gas difference is only 3.584e-8 of initial gas atoms in this pair.
Both laws predict substantial gas loss to the film under the assumed capture law.
The resulting low density removes the initial small-Kn basis for a collisional gas description.
The late endpoint is a conditional mathematical result, not an admitted physical prediction.

Across the campaign, initial Kn ranges from 0.00486 to 0.00823.
The largest law-choice inventory difference occurs at an 800 K wall and a 600 K gas.
It is 1.327% of initial total atoms, below the earlier near-equilibrium campaign maximum of 29.57%.
This does not establish a universal pressure-law error bound.
It changes the next priority: examine velocity distributions, spatial wall arrival, and collision-to-loss times before extending fixed-Maxwellian wall feedback.
Do not use a more detailed wall temperature solver to hide an unqualified incident distribution.

## Numerical verification

The [protocol](../../requirements/studies/S-01-WALL-OPERATING-INVENTORY.md) fixes the campaign and budgets.
The reference uses analytic continuous-time wet/dry populations and independent constitutive expressions.
It separately checks physical initial pressure, atom counts, volume mapping, and elapsed seconds.

| Check | Maximum normalized error | Declared limit |
| --- | --- | --- |
| Atom conservation | 3.860e-14 | 1e-12 |
| Energy conservation | 1.025e-15 | 1e-12 |
| Physical scales and pressure mapping | 2.221e-15 | 1e-12 |
| Independent final inventories | 8.980e-5 | 0.005 |
| Inventory time-refinement change | 2.692e-4 | 0.005 |
| Independent integrated energies | 8.980e-5 | 0.005 |
| Energy time-refinement change | 2.692e-4 | 0.005 |

All 46 tests in the imported Rust harness pass.
One new test checks the independent volume and area/volume scaling factors.
The previous paired and component tests remain included, with shared caloric tests repeated through both module paths.
Parser checks reject stale, missing, duplicate, nonfinite, and undeclared-law rows.
The Kn diagnostic checks inverse-pressure scaling and the equivalent inverse-inventory relation at fixed temperature.

## Reproduction

```sh
/Users/noahs/.cargo/bin/rustc --edition=2021 --test scientific/continuous-extraction/wall_operating_inventory.rs -o /tmp/wall-operating-tests
/tmp/wall-operating-tests
/Users/noahs/.cargo/bin/rustc --edition=2021 -O scientific/continuous-extraction/wall_operating_inventory.rs -o /tmp/wall-operating
/tmp/wall-operating > output/graduate-wall-operating-20261130/results.csv
/Users/noahs/Developer/salamander-env/envs/moose/bin/python scientific/continuous-extraction/audit_wall_operating_inventory.py
```

The output directory retains all raw rows, fine endpoint regime screens, paired differences, budgets, and source hashes.
The numerical PASS applies only to the declared comparison and resolution checks.
Physical kinetic closure, measured surface inputs, wall feedback, and app integration remain open.

## Final software checks

`npm run typecheck`, `npm run typecheck:infrastructure`, `npm run build`, `npm run check:site`, and `git diff --check` pass.
The existing build chunk-size warning remains. No app execution path changes.
