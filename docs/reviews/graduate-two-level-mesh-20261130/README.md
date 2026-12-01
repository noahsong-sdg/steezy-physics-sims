# Surface-focused two-level slab assessment

Date: 30 November 2026.

## Problem and change

The previous uniform spatial grid failed eight high-opacity resolution cases.
Each cell has a constant source and opacity. Large surface cells cannot resolve the source variation in the photon escape layer.
In simple terms, the grid averages over regions that need separate values.

The native solver now accepts an optional `surface4` mesh field.
It uses the symmetric fourth-power cell map declared in the [protocol](PROTOCOL.md).
Cell opacity uses physical width. Mean populations and collision energy use physical-width weights.
This is a bounded change to spatial resolution, with no change to rates, equations, or boundary conditions.
The chosen map provides a direct surface-resolution test without introducing an adaptive selection rule.
It is not established as an optimal mesh.

## Checks

The eight Python regression tests pass: the five existing tests and three new mesh tests.
The new tests check positive symmetric unit-sum widths, weighted population and collision energy, opacity consistency, old commands, and invalid mesh inputs.
Three native Rust tests pass.
All 96 retained uniform outputs remain byte-identical under the original six-field command; see [compatibility evidence](compatibility.json).

Commands run from the repository root:

```sh
/Users/noahs/Developer/salamander-env/envs/moose/bin/python -m unittest discover -s scientific/electron-applicability -p 'test_two_level*.py'
/Users/noahs/.cargo/bin/rustc --edition=2021 --test scientific/electron-applicability/two_level_transfer.rs -o /tmp/two-level-mesh-tests
/tmp/two-level-mesh-tests
npm run typecheck
npm run typecheck:infrastructure
npm run build
npm run check:site
```

Both typechecks, build, and site checks pass. The build retains its existing large-chunk warning.
The site check does not establish browser runtime behavior.

## Review and claim limits

The change preserves the original uniform calculation order and CSV schema.
Only the explicit surface mesh adds a physical-fraction column.
No persisted app data, app execution path, network access, or external data permissions change.
The adjacent invariants are positive opacity, physical populations, symmetric boundaries, and consistent physical-volume accounting.
The independent reference uses analytic cell-integral kernels and a separate boundary-based mesh construction.
Numerical agreement does not establish multilevel lithium accuracy, cylindrical transport, or device validation.
Keep quantitative radiation-loss app integration closed.

## Completed campaign

All 16 cases pass the independent population, nonlinear residual, and energy criteria.
Nine cases pass all resolution criteria; seven still fail spatial refinement.
All angular and frequency comparisons pass.
The campaign exits with status 1 because spatial acceptance is incomplete.
All 160 native and reference outputs are retained in the local private-data mesh directory.
The [summary](summary.json) records their manifest identity; the [case table](summary.csv) retains each result.

Maximum errors or changes across the declared cases:

| Quantity | Maximum |
| --- | ---: |
| populationError | 1.53291261e-08 |
| nonlinearResidual | 9.48711145e-14 |
| energyError | 2.21958725e-10 |
| spatialPopulationChange | 0.000905668602 |
| spatialFluxChange | 0.02252237 |
| angularPopulationChange | 3.19608751e-07 |
| angularFluxChange | 8.38394746e-07 |
| frequencyPopulationChange | 8.93737362e-10 |
| frequencyFluxChange | 4.49065428e-07 |

The result supports further spatial work, not admission of a radiation-loss correction.
A subsequent study must declare any new mesh or numerical method before its acceptance run.
The seven failures remain evidence; do not relax their criteria.
