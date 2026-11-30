# Marathon process studies: product, energy, and operating limits

## Purpose and evidence status

These studies connect graduate-level derivations to engineering decisions.
They do not establish graduate mastery or predict Marathon hardware performance.
The separator account is a new executed study. The target account reuses verified retained thermal evidence.
Both remain conditional scenarios. Physical qualification and app integration remain false.

The previous results used different collection windows and normalized atom rates.
This made it difficult to compare delivered composition, recovery, throughput, and power together.
The correction reuses the conservative Rust transport solver and adds one common product account.
This preserves existing numerical methods and avoids a second transport implementation.
The old 27-row momentum output remains byte-identical with default diffusivity.

## Separator: derive the process account

Let x = r²/R². Equal increments of x contain equal cylinder volumes.
Let y_j(x,t) be isotope inventory per unit x, divided by initial total atoms N₀.
A positive radial flux points outward:

```math
F_j=\frac{4D}{R^2}x\left(\beta_j y_j-\partial_x y_j\right),\qquad
\beta_j=\frac{m_j\Omega^2R^2}{2k_BT},\qquad
\partial_t y_j=-\partial_xF_j+f_j/\tau-y_j/\tau.
```

No radial flux crosses the axis or outer wall in this model.
Integration cancels the internal fluxes. Initial inventory plus feed equals remaining inventory plus product plus tails.
The product receives distributed removal from x < 0.5. This is not a resolved outlet jet.

Define collected atoms C_j = N₀ integral of product removal over the complete run.
Then integrated purity is C₆/(C₆+C₇).
Available-light recovery is C₆ divided by initial plus supplied light atoms.
Average product mass rate is (m₆C₆+m₇C₇)/duration.
Endpoint composition and endpoint rate describe the final instant. They are not averages or demonstrated steady values.
Recovery against supplied feed alone differs during startup because initial inventory can also leave.

The neutral angular momentum balance is:

```math
\frac{dL}{dt}=\mathcal{T}+\dot L_{\rm feed}-(\tau^{-1}+\gamma)L,
\qquad \Omega=L/\mathcal{I},\qquad
E=\tfrac32Nk_BT+L^2/(2\mathcal{I}).
```

Stationary feed brings no angular momentum. Product and tails carry angular momentum away.
Radial redistribution changes inertia, so fixed torque does not prescribe rotation speed.
The isothermal energy account includes drive work, particle energy, drag export, and signed bath heat.
Backward Euler numerical dissipation remains separate from physical heat.

For a declared radial-current annulus, the ideal torque and resistance give:

```math
\mathcal{T}=IB(R^2-a^2)/2,\quad
R_e=\frac{\ln(R/a)}{2\pi\ell\sigma},\quad
P_{\rm account}=\mathcal{T}\Omega+I^2R_e.
```

This mapping assumes full torque transfer to neutrals.
It does not solve ion slip, electron heating, ionization, electrode losses, or current closure.
Mechanical work plus resistive heat is a partial electrical account, not facility power or a validated efficiency.
The imposed temperature bath is separate. Resistive heat does not silently enter its gas equation.
Specific account energy divides integrated electrical-account energy by collected light atoms.
It does not describe energy per atom at a specified commercial assay.

## Separator results and uncertainty

Initial pressure is 10 Pa at 500 K, radius 0.12 m, and length 0.8 m.
The initial light fraction is 7.59%. Each run lasts five residence times and starts from rest.
Physical initial inventory stays fixed across the temperature sensitivities.

| Residence time, s | Integrated light purity | Available-light recovery | Average product, mg/s | Average mechanical power, W |
| --- | ---: | ---: | ---: | ---: |
| 0.05 | 7.59062% | 41.6446% | 6.02415 | 0.0466672 |
| 0.5 | 7.63117% | 40.2543% | 0.579175 | 0.274536 |
| 5 | 7.75595% | 36.5233% | 0.0516946 | 0.510650 |

Resistive power is 0.000121491 W in these baseline cases.
Specific account energies are 1.17647e-21, 7.14459e-20, and 1.46438e-18 J per collected light atom.
These small modeled loads exclude the discharge and auxiliary loads listed above.
The bath removes average heat of 0.0188753, 0.0650150, and 0.0232093 W, respectively.
Changing residence time also changes feed rate. This is not a fixed-throughput comparison.
A longer residence time improves purity here, but decreases delivered mass rate and light recovery.

The campaign varies torque, drag, diffusivity, and conductivity independently by factors 0.5 and 2.
Temperature varies through 400, 500, and 600 K.
At 5 s residence time, the resulting integrated purity range is 7.63299–8.19945%.
Available-light recovery ranges from 27.0243% to 40.1952%; average product ranges from 0.0361578 to 0.0578186 mg/s.
Specific account energy ranges from 3.54864e-19 to 6.81810e-18 J per collected light atom.
These are one-input sensitivity envelopes, not joint worst cases or confidence intervals.
They do not bound wall loss, axial flow, discharge closure, or material-data error.

All 165 rows pass species, momentum, energy, and numerical-dissipation screens.
All 66 separate refinement comparisons pass the declared 1% criterion.
The largest final comparison is 0.015203%. This is a resolution difference, not a rigorous continuum error bound.
The shared Rust harness passes 13 tests. Four Python tests check definitions and reject incomplete or stale tables.
The [protocol](../../requirements/studies/S-01-PROCESS-ACCOUNT.md) fixes the cases and criteria.
The [machine-readable evidence](../../../output/graduate-process-studies-20261130/evidence.json) retains all fine outputs, envelopes, comparisons, and identities.

## Published evidence and transfer limits

[Wijnakker and Granneman, 1980](https://www.degruyterbrill.com/document/doi/10.1515/zna-1980-0815/pdf) report argon and xenon rotation, temperature, and pressure measurements.
Their study connects radial current and magnetic field to rotation, and shows why heating limits separation.
It supports these mechanisms. It does not validate this lithium feed, outlet, conductivity, or delivered product assay.
The project already used this evidence; it is not a new held-out validation set.

[Bouledroua, 2006](https://www.jspf.or.jp/JPFRS/PDF/Vol7/jpfr2006_07-217.pdf) calculates dilute monatomic alkali viscosity and thermal conductivity.
Its lithium fit covers 100–3000 K. It does not supply the isotope diffusivity or discharge conductivity assumed here.
A viscosity fit cannot supply a measured uncertainty interval for those different coefficients.
The [operating-inventory wall study](../graduate-wall-operating-20261130/README.md) shows why wall capture and rarefaction can invalidate a fixed gas inventory.
The [open thermal study](../graduate-open-thermal-20261129/README.md) separately tests temperature evolution with prescribed heating.
These component studies identify omitted effects; they do not close the present process model.

## Target: transport, heat, and two backings

[Marathon's public description](https://www.marathonfusion.com/beam-driven-fusion/) specifies a deuterium beam, lithium-tritide target, and cooled substrate.
It establishes architecture, not the dimensions or material coefficients in our scenario.
The retained scenario starts with 100 keV and 10 mA for ten seconds, followed by five seconds of cooling.
The beamline delivers 9.9925905 mA of charged current over 0.001270195 m².
Delivered charged power is 999.2591 W. Neutral-product power of 0.740947 W remains unresolved.
Do not add that power to target heat without tracking where the neutral products stop.
Returning nuclear-radiation heating is disabled in these retained thermal cases.
Their convergence therefore does not qualify combined charged-particle and nuclear heating.

Stopping and fusion are separate transport processes:

```math
\frac{dE}{dz}=-S(E),\qquad
\frac{d\dot N_D}{dz}=-n_T\sigma(E)\dot N_D,\qquad
\dot N_n=\int n_T\sigma(E)\dot N_D\,dz.
```

Stopping removes beam kinetic energy. Reaction products can deposit energy or escape.
A coupled neutron/photon heating tally requires consistent source normalization and energy accounting.
Do not add locally deposited photon energy twice when photons are transported explicitly.
[OpenMC's tally definitions](https://docs.openmc.org/en/stable/usersguide/tallies.html) distinguish `heating` from `heating-local` and report energy per source particle.
[NIST PSTAR](https://physics.nist.gov/PhysRefData/Star/Text/PSTAR.html) supplies proton stopping tables.
Those tables alone do not validate deuterium stopping in lithium tritide.
The current compound-stopping approximation remains a model uncertainty.

Solid heat capacity, conduction, contact conductance, and coolant enthalpy transport determine temperature.
For fixed coefficients and fixed source shape, the thermal equations are linear in source amplitude.
With the initial solid and inlet at the same temperature, scaling source amplitude scales the temperature rise.
This gives a sensitivity calculation without another mesh run. It does not include temperature-dependent source or material feedback.

| Backing | Retained peak, K | Final joint-history difference, K | Peak for 0.8× frozen forcing, K | Peak for 1.2× frozen forcing, K |
| --- | ---: | ---: | ---: | ---: |
| Copper | 398.2202 | 0.0262475 | 377.2061 | 419.2342 |
| Stainless steel 316 | 471.6533 | 0.0260176 | 435.9527 | 507.3540 |

The ±20% forcing range is an assumed sensitivity, not a measured source uncertainty.
Both retained cases pass source and joint thermal checks. Independent stored-energy audits also pass.
This report verifies retained input, case, and thermal file hashes before using their results.
The maximum audit discrepancies are 1.1432e-6 J for copper and 1.7629e-6 J for steel.
The [target protocol](../../requirements/studies/S-02-TARGET.md) defines these checks and their limits.

A separate one-dimensional contact estimate gives ΔT = (P/A)R_contact.
Using delivered charged power, the beam footprint, and an assumed resistance of 1e-4 m² K/W gives 78.67 K.
This is a column estimate, not an additional computed peak or a guaranteed bound for the two-dimensional target.
It shows why an unknown contact can matter more than the 73.43 K backing difference.
It does not prove a reversal of the material ranking.

An arbitrary 500 K screen gives frozen-forcing current crossings of 19.6723 mA for copper and 11.5794 mA for steel.
These use delivered charged current and fixed footprint, coolant, source history shape, and material coefficients.
The 500 K screen is an exercise threshold. It is not a film, backing, tritium-retention, or safety allowable.
Do not operate or rank hardware from these crossings.

## Remaining limits and next decisions

| Question | Present conclusion | Next evidence that can change the conclusion |
| --- | --- | --- |
| Separator product and power | Purity alone hides throughput and energy tradeoffs. | Applicable drive loss, diffusivity, wall capture, and outlet data; report joint responses. |
| Separator temperature | An imposed bath can hide required heat removal. | Couple applicable gas, wall, and discharge energy only when it changes product or power conclusions. |
| Target normal-operation temperature | Copper is cooler in this fixed scenario. | Applicable stopping, film/contact data, footprint, and cooling assumptions with propagated uncertainty. |
| Nuclear heat and shielding | Deep steel sampling and benchmark discrepancies remain unresolved. | Resolve the response precision needed for deposited heat or shielding decisions. Do not treat missed scores as zero. |
| Stress and service life | Conditional elastic stress is not a failure or life prediction. | Applicable support/contact geometry, strength, plasticity, thermal cycles, and irradiation properties. |
| Shutdown heat | Modeled activation paths do not bound omitted heat. | Reachable production paths, decay data, irradiation history, and deposited decay-energy fractions over the claimed interval. |

For activation, solve production and decay balances before converting activity to heat.
A decay energy multiplied by activity still needs the locally deposited energy fraction.
An omitted production path cannot be assigned zero uncertainty merely because it is absent from the network.

The priority is now the two decision studies and their assessments.
Keep detailed atomic and transport failures visible, but extend solvers only when their error affects a stated study conclusion.
A named independent review and completed learner assessments remain open.

## Reproduction

Run the commands from the repository root. Use the scientific Python environment with NumPy and SciPy.

```sh
/Users/noahs/.cargo/bin/rustc --edition=2021 --test scientific/continuous-extraction/process.rs -o /tmp/separator-process-tests
/tmp/separator-process-tests
/Users/noahs/.cargo/bin/rustc --edition=2021 -O scientific/continuous-extraction/process.rs -o /tmp/separator-process
/tmp/separator-process > output/graduate-process-studies-20261130/separator.csv
/Users/noahs/Developer/salamander-env/envs/moose/bin/python scientific/continuous-extraction/audit_process.py
/Users/noahs/Developer/salamander-env/envs/moose/bin/python -m unittest discover -s scientific/continuous-extraction -p test_process.py -v
```

The auditor reads the existing target campaign. It does not run a new target or nuclear solver.

## Software verification

The process Rust harness passes 13 tests. The adjacent thermal harness passes 15 tests.
The previous momentum and thermal CSV files remain byte-identical at their default inputs.
The Python account suite passes four tests, including missing, duplicate, stale, nonfinite, and incorrect-denominator cases.
The tutorial/equation renderer set passes 41 tests.
`npx playwright test e2e/process-studies.spec.ts` passes both desktop and phone checks.
Both TypeScript checks, the production build, site asset checks, and focused ESLint checks pass.
The existing build chunk-size warning remains. No deployment occurred.
Logs, environment versions, results, and identities are retained in the study output directory.
