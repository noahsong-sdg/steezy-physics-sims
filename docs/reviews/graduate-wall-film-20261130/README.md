# Local wall flux with finite film storage

## Result

All 648 declared cases pass the analytic comparison and separate time-refinement gates.
All 16 Rust tests pass: six new coupling tests and ten inherited boundary/applicability tests.
This is a conditional component reference.
It does not establish separator operation or a complete wall energy balance.

## Execution path and change

The previous wall-moment module prescribed incident density and outward flux independently.
It could not determine whether a finite film could supply the returned atoms.
The preceding surface inventory module used independent synthetic frequencies.
It did not obtain particle exchange from local Maxwellian crossing flux.

The new reference connects the verified wall moments to a closed gas/film account.
It derives capture frequency from exchange probability, local thermal speed, wall area, and volume.
It derives wet-film emission from the existing NIST wall saturation-pressure fit.
A common probability enforces the assumed reciprocal exchange law.
It is a sensitivity input, not a measured hot-wall coefficient.
The separate empirical evaporation factor 1.66 is not used here.

The backward-Euler solve selects the wet or dry constraint before accepting its endpoint.
It never accepts negative film and then clips it.
If the film cannot supply saturation emission, return uses only stored and incident atoms.
This dry limit assumes immediate diffuse return and has no substrate-bound residence time.
Do not interpret it as measured desorption from bare steel.

The wall-moment types and function now have crate-level visibility for reuse.
Their formulas remain unchanged.
The earlier 1296-row boundary campaign reproduces byte for byte.
No app model or default changes.

## Assumptions and energy boundary

The box has fixed volume 0.01 m³ and exchange area 0.1 m².
The atomic gas is uniform and Maxwellian next to the wall, with zero mean velocity.
Gas and wall temperatures are externally fixed.
The film retains constant exchange area until depletion.
Bound sites, morphology, and temperature feedback remain absent.

Counts use the flux-balance inventory Nstar as their scale.
At equal gas and wall temperature, sufficient total inventory gives saturation pressure at equilibrium.
At unequal temperatures, this prescribed boundary gives equilibrium gas pressure proportional to sqrt(Tg/Tw).
This relation follows from the assumed two one-way fluxes.
It does not establish a general thermal-transpiration law or actual separator pressure.

The module records incident and returned kinetic energies separately.
Each crossing atom carries the tested 2kT thermal moment.
The gas bath supplies internal-energy change plus net kinetic-energy export.
The reported residual checks this gas/bath account only.
Film binding energy and wall energy storage are unsolved.
Do not relabel net kinetic-energy transfer as total wall heat.
No prescribed wall drag is added, so this reference introduces no duplicate drag heating.

## Independent comparison

The analytic wet solution is `G(s) = 1 + (G0 - 1) exp(-s)`, with s = a t.
Film inventory is total count minus G.
For total count below one, the reference locates the exact film-depletion time.
It then integrates the dry branch at constant gas inventory.
The integrated capture count uses the analytic integral of G.
Return follows from particle conservation.
Independent pressure, frequency, and count-scale calculations check physical units separately.

| Check | Maximum | Declared budget |
| --- | --- | --- |
| Relative particle residual | 9.690e-15 | 1e-12 |
| Relative gas/bath energy residual | 2.017e-14 | 1e-12 |
| Relative frequency/count-scale difference | 1.555e-15 | 1e-12 |
| Finest normalized inventory error | 8.890e-5 | 0.005 |
| Last inventory refinement | 0.0002665 | 0.005 |
| Finest normalized kinetic-account error | 8.890e-5 | 0.005 |
| Last kinetic-account refinement | 0.0002665 | 0.005 |

The campaign sweeps wall temperature, gas/wall temperature ratio, gas and film inventories, exchange probability, and duration.
It uses 128, 512, and 2048 steps.
The [protocol](../../requirements/studies/S-01-WALL-FILM.md) defines the full grid and budgets before execution.
The loader rejects duplicate, missing, stale-schema, and nonfinite inputs.

## Reproduction

```sh
/Users/noahs/.cargo/bin/rustc --edition=2021 --test scientific/continuous-extraction/wall_film.rs -o /tmp/wall-film-tests
/tmp/wall-film-tests
/Users/noahs/.cargo/bin/rustc --edition=2021 -O scientific/continuous-extraction/wall_film.rs -o /tmp/wall-film
/tmp/wall-film > output/graduate-wall-film-20261130/results.csv
/Users/noahs/Developer/salamander-env/envs/moose/bin/python scientific/continuous-extraction/audit_wall_film.py
```

The output directory retains raw rows, audit output, individual comparisons, and source/input hashes.
The independent analytic model shares the declared physical assumptions; it does not test their experimental applicability.
Measured surface laws, local spatial validity, complete film/wall energy, evolving temperature, isotope effects, and device validation remain open.

`npm run typecheck`, `npm run typecheck:infrastructure`, `npm run build`, `npm run check:site`, and `git diff --check` pass.
The existing build chunk-size warning remains.
No browser execution path changed.
