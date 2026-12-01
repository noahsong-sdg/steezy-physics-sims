# Fine surface-mesh study

Date: 30 November 2026. Status: complete; three spatial failures remain.

## Problem and implementation

Seven surface-grid cases still fail spatial refinement at 256 cells.
The transfer operator uses a constant source and opacity in each cell.
The observed refinement differences show that this spatial approximation is not sufficiently resolved for the declared outputs.
In simple terms, the cells still average over variation that affects escaped radiation.

The explicit surface4 mode now permits up to 1024 cells.
Uniform inputs retain the 256-cell limit, including old six-field commands.
This is the smallest change that tests continued refinement without introducing a new transfer method.
The mesh map, equations, rates, tolerances, and acceptance budgets are unchanged.
The [protocol](PROTOCOL.md) was committed before this extension or its calculations.

## Execution and retention

The sequential runner is `scientific/electron-applicability/check_two_level_fine_mesh.py`.
It saves each completed native output and `/usr/bin/time -l` report immediately.
The local raw directory is `/Users/noahs/Developer/plasma-private-data/two-level-fine-mesh-20261130`.
A completed case enters the public CSV only after all five settings and the prior 256-cell byte comparison finish.
The final summary and manifest are written only after all seven cases complete.
Their absence means the study has not completed; do not infer acceptance from an individual output.

Command:

```sh
/Users/noahs/Developer/salamander-env/envs/moose/bin/python scientific/electron-applicability/check_two_level_fine_mesh.py /tmp/two-level-fine-mesh docs/reviews/graduate-two-level-mesh-20261130/summary.csv docs/reviews/graduate-two-level-fine-mesh-20261130/summary.json /Users/noahs/Developer/plasma-private-data/two-level-fine-mesh-20261130
```

## Verification and review

Nine Python tests pass under `python -m unittest discover -s scientific/electron-applicability -p 'test_two_level*.py'` using the scientific environment.
Three native tests pass after `rustc --edition=2021 --test scientific/electron-applicability/two_level_transfer.rs -o /tmp/two-level-fine-tests` and `/tmp/two-level-fine-tests`.
`npm run typecheck`, `npm run typecheck:infrastructure`, `npm run build`, and `npm run check:site` pass.
The build retains its existing large-chunk warning.

The new regression accepts an even surface grid above the old limit, while invalid odd and oversized surface grids and oversized uniform grids are rejected.
Existing tests check weighted accounting and old-command compatibility.
The changed execution path selects the mesh before validating its permitted size; validation still precedes matrix allocation.
No persisted app schema, network path, external data permission, or app calculation changes.
Numerical and physical acceptance remain open. Do not connect this study to quantitative app radiation losses.

## Completed results

All seven cases pass source residual and energy criteria. Four pass all resolution criteria.
Three retain failed spatial criteria; all angular and frequency comparisons pass.
All seven repeated 256-cell outputs remain byte-identical.
The campaign exits with status 1 because acceptance is incomplete.

| theta | epsilon | reference depth | spatial flux change | resolution |
| ---: | ---: | ---: | ---: | --- |
| 1.0 | 0.001 | 1000.0 | 0.066954% | pass |
| 1.0 | 0.001 | 100000.0 | 0.302524% | fail |
| 1.0 | 0.1 | 100000.0 | 0.034293% | pass |
| 5.0 | 0.001 | 1000.0 | 0.114180% | fail |
| 5.0 | 0.001 | 100000.0 | 0.413381% | fail |
| 5.0 | 0.1 | 1000.0 | 0.008814% | pass |
| 5.0 | 0.1 | 100000.0 | 0.060197% | pass |

All 71 retained file identities and the manifest hash were verified after completion.
The 35 sequential native calls took 617.618 seconds in total.
Maximum reported child peak resident memory was 10387456 bytes.
These are operational observations for this machine, not a performance comparison with another solver.
The [case table](summary.csv) and [summary](summary.json) retain the scientific decisions and identities.
The three failed cases require further spatial work; physical and app acceptance remain open.
