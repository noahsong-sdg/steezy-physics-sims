# Film sampling and combined thermal verification — 2026-11-27

Both backing cases pass the declared bounded-temperature numerical checks for the frozen app scenario.
The results remain offline. Qualification covers the conduction kernel on the specified mesh and time sequence.
It does not qualify the interactive coupled controller or a resolved film photon-heating map.

## Results

| Quantity | Copper | 316 stainless reference |
| --- | ---: | ---: |
| Film neutron heating | 18.4553 nW | 18.4183 nW |
| Worst film-bin standard error, reference runs | 2.350% | 2.355% |
| Steady maximum temperature | 314.150510 K | 314.150510 K |
| Convergence/sensitivity budget | 0.74214 mK | 0.74219 mK |
| Declared temperature gate | Pass: below 1 mK | Pass: below 1 mK |

The thermal coefficients are the app's scenario inputs for both materials.
They are not measured copper or stainless properties. These temperatures do not establish a material preference.
See [README.md](README.md) for the source, geometry, inventory, and composition assumptions.

The combined source includes:

- 14.4655544 W of primary beam stopping and fusion-alpha deposition in the film.
- 985.5516545 W of transmitted beam power, absorbed at the film/backing interface.
- Resolved nuclear heating: 0.183456 mW for copper and 0.211398 mW for stainless.
- A separate bound for unresolved non-neutron film deposition.

The source exporter now integrates charged-particle heat in each source bin.
Its sum agrees with the existing app energy ledger. Conservative rebinning preserves power during mesh refinement.
The interface source preserves the app's explicit zero-range backing absorption model.
The reference source counts primary charged-particle heat and neutron-induced heating once each.

## Film sampling

The former collision estimator scored film heating only when rare interactions occurred.
In simple terms, most neutron histories contributed no information about a very thin film.
More spatial bins made the empty-bin problem worse.

The installed OpenMC implementation permits neutron-only `heating` tallies with a track-length estimator.
Each neutron path contributes heating through the kerma coefficient and its path length.
The new tallies preserve photon transport and the original collision tallies.
This reuses an existing estimator without changing the geometry, materials, source, or transport solver.

The study completed 20 transport runs and 132 million source histories.
Reference runs use 400000 particles per batch, 30 batches, and seeds 101, 202, and 303.
Each reference run uses 12 million histories.
The lower population uses three million histories per seed.
All film neutron bins are nonempty. Population comparisons remain within three conservative standard-error sums.

A synthetic verification film is 1000 times thicker, with the same density and neutron spectrum.
Its source depths scale with its thickness. This tests estimators; it is not a thicker beam-stopping prediction.
Track-length and collision neutron estimates agree within three standard-error sums in every depth bin.
The largest ratios are 1.81 for copper and 1.55 for stainless.
Refining depth tallies from 8 to 16 bins preserves their rebinned integrals within 1.1e-19 W.

Six paired physical cases retain exactly the original collision-tally results.
The new estimators therefore leave those transport results unchanged.

## Secondary film heating and the temperature bound

Photon and electron heating still require collision scoring in this implementation.
Their film field remains unresolved. The temperature calculation does not treat empty bins as converged zeros.

Film deposition is a nonnegative subset of whole-domain non-neutron deposition.
The whole-domain mean plus five conservative standard errors gives a heat-budget envelope:
21.7610 μW for copper and 23.8893 μW for stainless.
Component standard errors are added conservatively when their covariance is unavailable.
This is a five-standard-error sensitivity envelope, not a certified confidence interval.

The upper envelope retains backing deposition and adds the whole-domain non-neutron budget at the film front.
This deliberately overestimates the possible additional film source.
It is a sensitivity calculation, not a second physical energy ledger.

For this linear conduction model, the largest steady thermal resistance is at the film front:

`Rmax = [1/h + Lfilm/kfilm + Lback/kback] / area`.

Positivity bounds the transient temperature change by the worst steady response to the heat-budget envelope.
Including resolved nuclear-source uncertainty gives 0.493 μK for copper and 0.547 μK for stainless.
Direct thermal envelope runs also remain below those bounds.
The unresolved secondary field therefore fits inside the declared absolute temperature budget.
This qualification does not extend to local dose, activation, or damage tallies.

## Thermal convergence

The first uniform backing mesh gave a 2.207 mK cross-solver difference near beam turn-on.
Its first backing cell was too thick to resolve heat entering through the 1 μm film.
The fix grades backing coordinates as `Lback*(i/N)^2` near the interface.
It preserves total thickness and power while resolving the thin thermal layer with fewer cells.
Changing the heat source to a bulk backing source would change the stated physical model.

The spatial study uses 8, 16, 32, 64, and 128 cells per layer.
MOOSE uses BDF2 with cubic time grading at beam turn-on and turn-off.
The app's existing conduction kernel uses backward Euler on the same physical source and mesh.
The pulse has 10 seconds of heating and 5 seconds of cooling.
Every time point is checked against the requested sequence.

| Check | Worst result across both cases |
| --- | ---: |
| MOOSE temporal refinement, 2000 → 4000 steps per phase | 0.04037 mK |
| MOOSE spatial refinement, 64 → 128 cells per layer | 0.03756 mK |
| App temporal refinement, 16000 → 32000 steps per phase | 0.65322 mK |
| App kernel versus MOOSE | 0.66372 mK |
| Independent steady two-layer solution | error below 2e-8 K |
| Steady coolant/source power balance | relative error below 8e-10 |
| MOOSE transient energy residual | 0.248 mJ over approximately 10 kJ |
| App transient energy residual | below 4e-10 J |

The numerical budget adds cross-solver difference, final MOOSE temporal difference, spatial difference, and source sensitivity.
It is a convergence/sensitivity budget, not a proof of physical accuracy.

## Other corrected errors

Gmsh supplied endpoint node sets, but convection requires a side set.
The mesh loader now constructs side sets from the endpoint node sets.
This corrects boundary classification without changing geometry.

At beam shutoff, very small time steps caused Newton iteration to chase roundoff in the storage residual.
The model has linear equations and constant coefficients. It now uses MOOSE's linear solve.
This removes unnecessary nonlinear iteration without loosening the numerical tolerances.

MOOSE storage uses the supplied volumetric heat capacity as the product `density*specific_heat`.
Unit density expresses that product; it is not a replacement for the transport material density.
The case rejects unsupported contact resistance, initial temperature, or pulse conditions.
Resume checks reject changed source snapshots or thermal definitions instead of silently reusing results.

## Reproduction and verification

Run from the app root with the existing isolated environment:

```sh
./node_modules/.bin/tsx scripts/salamander/export-source.ts /Users/noahs/Developer/fusion-framework-benchmark/film-thermal-source.json
/Users/noahs/Developer/salamander-env/envs/moose/bin/python scripts/salamander/film_study.py
/Users/noahs/Developer/salamander-env/envs/moose/bin/python scripts/salamander/thermal_study.py
/Users/noahs/Developer/salamander-env/envs/moose/bin/python scripts/salamander/verify_film_thermal.py
/Users/noahs/Developer/salamander-env/envs/moose/bin/python -m unittest discover -s scripts/salamander -v
```

Final checks passed: five regression tests, 20 transport runs, 26 qualified thermal runs, and 46 HIT input validations.
Statepoints confirm particle populations, seeds, batches, photon transport, and the neutron track-length estimator.
Source hashes match current app source files. Thermal code hashes are recorded separately.
`python -m py_compile`, `npm run typecheck`, `npm run build`, and `git diff --check` passed.
The build retains Vite's large-chunk warning.

Raw evidence is in `/Users/noahs/Developer/fusion-framework-benchmark/film-thermal/`.
Read `protocol.json`, `summary.json`, `thermal-summary.json`, and `verification.json` for machine-readable results.
Each case retains its inputs, source definition, run log, and outputs.
Historical failed or coarse trials remain separate from the 26 qualified thermal cases.

## Qualification boundary

The source remains cold and frozen. Thermal properties are constant and uncalibrated.
The source uses isotropic laboratory directions and mean neutron energies.
Primary alpha deposition, zero-range transmitted-beam absorption, and local secondary-electron deposition remain model assumptions.
Temperature feedback, evolving material properties, lateral heat flow, and full charged-particle transport were not verified.
The app comparison calls `advanceTargetConduction` with the verified mesh and time sequence.
The interactive coupled controller retains its existing discretization and remains outside this qualification.
