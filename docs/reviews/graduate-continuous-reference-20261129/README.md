# Continuous neutral extraction reference

## Question and result

The existing radial transport calculation has reflecting boundaries and a closed species inventory.
Its terminal collection partitions a batch. Dividing that yield by duration does not create continuous throughput.
The separate pumping and ideal-cascade references do not supply radial feed and removal terms.
This is a missing model connection, not an arithmetic defect in the batch result.

The new Rust reference adds explicit distributed feed and two radial collection regions.
It implements the [declared protocol](../../requirements/studies/S-01-CONTINUOUS-REFERENCE.md).
This small independent calculation tests open species accounting before adding momentum and energy exchange.
It preserves existing app behavior. No unqualified flow result enters the app.

The reference fixes rotation at 8,500 rad/s and neutral temperature at 500 K.
It uses 6 u and 7 u species, light feed fraction 0.0759, and diffusivity 0.02 m²/s.
Uniform-volume feed and uniform removal frequency are declared scenario assumptions.
Atoms removed from the inner half-volume enter product; the remainder enter tails.
There is no resolved inlet, axial velocity field, electrode model, or extraction aperture.

## Equations and numerical method

For each species, cell inventories obey `dn/dt = A n + F x q - Λ n`.
The conservative radial operator A uses Scharfetter–Gummel face rates on equal-volume cells.
The centrifugal exponent is `m Ω² R²/(2 k T)`.
The axis and wall have reflecting radial boundaries.
The source weights sum to one and the removal frequency is `1/τ` in every cell.
Feed is `1/τ` reference inventories per second.
One initial reference inventory has the feed composition.

Backward Euler solves source, transport, and removal together.
A positive tridiagonal elimination avoids subtracting nearly equal stiff diffusion coefficients.
Outlet accumulators use the same new-time inventories as the sink.
No clipping or normalization conceals inventory error.
For each isotope, initial plus injected inventory equals remaining plus product plus tails.
The uniform sink also gives an analytic total-inventory control independent of the radial redistribution.

## Results and interpretation

Each case runs for five residence times.
The finest calculation uses 128 radial cells and 2,048 time steps.
Product rate uses reference inventories per second, not apparatus atoms per second.
Integrated light recovery divides collected product light by initial plus injected light.
It includes uncollected vessel inventory in the available-light denominator.
This definition differs from an instantaneous outlet/feed recovery.

| Residence time, s | Final product light fraction | Integrated product light fraction | Integrated light recovery | Final product rate |
| --- | ---: | ---: | ---: | ---: |
| 0.05 | 0.0771816 | 0.0770521 | 0.379092 | 8.85830 |
| 0.5 | 0.0783080 | 0.0782600 | 0.346864 | 0.804178 |
| 5 | 0.0785469 | 0.0785411 | 0.340188 | 0.0788623 |

Longer residence time gives a higher inner-product purity under these conditions.
The slower specified feed also reduces product number rate.
Integrated product composition differs from the final instantaneous composition because collection includes startup.
These cases have different physical durations and feed rates.
They are not equal-duration production comparisons or a measured residence-time distribution.

## Verification

All 27 declared cell/time/residence combinations completed.
The largest normalized species-balance residual is 6.14e-14, below 1e-10.
The largest finest spatial change is 1.05e-6 relative.
The largest finest temporal change is 1.08e-7 relative.
An independent Python/SciPy calculation assembles face fluxes and accumulator states directly.
It uses a continuous-time matrix exponential, not the Rust tridiagonal solver or its time discretization.
Its largest relative output difference is 1.06e-7.
Each is below the declared 0.01 numerical criterion.
The independent comparison checks time integration and operator assembly within the same physical model.
It is not an experimental comparison.

Five Rust tests cover zero rotation, equal masses, reversed rotation, closed inventory, feed without extraction, empty-vessel filling, no-feed draining, and invalid inputs.
Reversing rotation preserves this radial model because its centrifugal term depends on Ω².
It does not test directional electrode or axial-flow effects.

## Reproduction and remaining work

Run from the repository root:

```sh
/Users/noahs/.cargo/bin/rustc --edition=2021 --test scientific/continuous-extraction/reference.rs -o /tmp/continuous-tests
/tmp/continuous-tests
/Users/noahs/.cargo/bin/rustc --edition=2021 -O scientific/continuous-extraction/reference.rs -o /tmp/continuous-reference
/tmp/continuous-reference > output/graduate-continuous-reference-20261129/results.csv
/Users/noahs/Developer/salamander-env/envs/moose/bin/python scientific/continuous-extraction/audit.py
```

The retained directory contains results, test output, audit output, and evidence with source hashes.
The scientific Python environment supplies NumPy and SciPy for the independent calculation.
The Rust calculation has no external crate dependency.

S-01.05 and S-01.06 remain open for the full study.
The next coupling must carry injected and removed angular momentum and energy, with explicit feed and outlet states.
It must also establish or bound mixing, source geometry, and discharge assumptions.
A physical assay comparison remains necessary before a device-product claim.

## Repository checks

`npm run typecheck`, `npm run typecheck:infrastructure`, `npm run build`, and `npm run check:site` passed.
`git diff --check` passed. The existing build chunk-size warning remains.
This change adds an offline reference and evidence records; it changes no browser execution path.
No new browser check was required for this reference.
