# Logarithmic slab mesh comparison

Date: 30 November 2026. Status: complete; four spatial failures remain.

## Problem and change

Three fourth-power cases still fail spatial refinement at 1024 cells.
The cell-constant formal solution passes energy and independent component checks, but its outputs still depend too much on physical cell width.
In simple terms, the grid has not resolved all variation that affects escaped light.

Add the explicit `surface-log` mode under the [prospective protocol](PROTOCOL.md).
Its symmetric mesh uses constant increments in log(1+reference optical depth) from each surface.
It has no fitted concentration parameter and does not use the solved answer to choose widths.
The solver shares its existing physical-volume accounting with surface4.
The new mesh does not change the transfer operator, populations, atomic rates, or boundary conditions.
It is a bounded alternative to another cell-limit increase or a change to source reconstruction.
Its optimality and acceptance are not assumed.

## Verification and execution path

The native input parser selects the explicit mesh before checking the cell limit.
The mesh helper checks its real domain and returns physical widths.
Those widths enter ground-reference cell depth, population-dependent opacity, mean populations, and collision energy.
Uniform and surface4 paths retain their previous arithmetic and output schemas.
There is no app calculation or persisted-data migration.

Eleven Python tests pass:

```sh
/Users/noahs/Developer/salamander-env/envs/moose/bin/python -m unittest discover -s scientific/electron-applicability -p 'test_two_level*.py'
```

Six Rust tests pass after compiling `two_level_transfer.rs` with `rustc --edition=2021 --test`.
The tests cover grid positivity, symmetry, unit physical volume, logarithmic spacing, invalid domains, weighted population and energy, and an independent eight-cell population comparison.
All 16 independent logarithmic-grid roots also complete their preliminary physical-population and residual checks.
These preliminary checks do not replace the declared native campaign.

## Campaign and limits

Run sequentially using `check_two_level_log_mesh.py` and a fresh raw directory.
The output CSV is partial until the final JSON summary and manifest exist.
Keep every failed criterion. Native completion or a closed energy balance alone does not establish spatial acceptance.
Physical lithium data, multilevel coupling, cylindrical geometry, and quantitative app radiation losses remain outside this numerical admission.

All 96 retained uniform and 16 retained 256-cell fourth-power outputs remain byte-identical; see [compatibility evidence](compatibility.json).
`npm run typecheck`, `npm run typecheck:infrastructure`, `npm run build`, and `npm run check:site` pass.
The build retains its existing large-chunk warning.

Campaign command:

```sh
/Users/noahs/Developer/salamander-env/envs/moose/bin/python scientific/electron-applicability/check_two_level_log_mesh.py /tmp/two-level-log-mesh docs/reviews/graduate-two-level-log-mesh-20261130/summary.json /Users/noahs/Developer/plasma-private-data/two-level-log-mesh-20261130
```

## Completed campaign

All 16 independent population, source residual, and energy checks pass.
Twelve cases pass all resolution checks; four fail spatial refinement.
All angular and frequency checks pass. The campaign exits with status 1 because acceptance is incomplete.
All 112 raw native and independent files and the manifest identity were verified after completion.
See the [case table](summary.csv) and [identity summary](summary.json).

| theta | epsilon | reference depth | failed spatial flux change |
| ---: | ---: | ---: | ---: |
| 1.0 | 0.001 | 1000.0 | 0.224508% |
| 1.0 | 0.001 | 100000.0 | 0.447402% |
| 5.0 | 0.001 | 1000.0 | 0.332410% |
| 5.0 | 0.001 | 100000.0 | 0.488800% |

The logarithmic map is not a complete remedy at the declared resolution.
Keep all failed evidence and continue spatial qualification before quantitative radiation-loss admission.
