# Fine logarithmic slab resolution

Date: 30 November 2026. Status: complete; all four bounded numerical-resolution cases pass.

## Problem and change

Four 256-to-512 logarithmic-grid cases still fail spatial refinement.
The population and energy equations pass their independent checks, but escaped flux remains sensitive to the spatial grid.
In simple terms, the cells still average over variation that affects the answer.

Extend only the explicit surface-log limit from 1024 to 2048 cells.
The uniform limit remains 256 and the surface4 limit remains 1024.
The [protocol](PROTOCOL.md) predates this extension and its calculations.
The logarithmic map, equations, and criteria are unchanged.
The separately checked [causal sweep](../graduate-causal-sweep-20261130/README.md) removes empty work without changing 128 retained outputs.
This bounded test measures further refinement before considering another spatial method.
It does not assume that the finer grid will pass.

## Checks and changed execution path

The input reader selects the per-mode limit before allocation.
The logarithmic helper validates its own 2048-cell domain and physical fractions.
Existing population and energy weights, formal transfer, and boundary handling are unchanged.
Tests accept an even logarithmic grid above the old limit and reject odd or oversized grids.
Uniform and fourth-power oversized inputs remain rejected.
Geometry tests include the new maximum size.

Twelve Python tests pass under:

```sh
/Users/noahs/Developer/salamander-env/envs/moose/bin/python -m unittest discover -s scientific/electron-applicability -p 'test_two_level*.py'
```

Seven Rust tests pass after compiling `two_level_transfer.rs` with `rustc --edition=2021 --test`.
`npm run typecheck`, `npm run typecheck:infrastructure`, `npm run build`, and `npm run check:site` pass.
The build retains its existing large-chunk warning.
The change affects no app calculation, persisted schema, network access, or data permission.

## Campaign

```sh
/Users/noahs/Developer/salamander-env/envs/moose/bin/python scientific/electron-applicability/check_two_level_log_fine.py /tmp/two-level-log-fine docs/reviews/graduate-two-level-log-mesh-20261130/summary.csv docs/reviews/graduate-two-level-log-fine-20261130/summary.json /Users/noahs/Developer/plasma-private-data/two-level-log-fine-20261130
```

The runner saves each completed call and its timing immediately.
A partial CSV does not establish campaign completion.
The final JSON summary and verified raw manifest are required before a final decision.
Keep physical validation, multilevel self-consistency, cylindrical transport, and app radiation-loss admission open.

## Completed result

All twenty sequential calls completed. All four cases pass the unchanged
population, escaped-flux, nonlinear-residual, and energy criteria.
The 1024-to-2048 relative flux changes are:

| Reference depth | theta | Relative flux change |
| --- | --- | --- |
| 1000 | 1 | 0.0002034095 |
| 100000 | 1 | 0.0006087630 |
| 1000 | 5 | 0.0003642716 |
| 100000 | 5 | 0.0006941498 |

Each is below 0.001. Separate angular and frequency comparisons also pass.
The [case table](summary.csv) and [summary](summary.json) retain the results.
All 41 raw identities (twenty output/time pairs plus the call log), the manifest,
runner, native source, mesh, executable, and prior case-table hashes were verified.
All four repeated 512-cell outputs are byte-identical to their retained predecessors.
The native source imports its unchanged quadrature helper from `slab_escape.rs`;
that helper was last changed in commit `568d3c6b`.

Peak per-call resident memory is 35,799,040 bytes (34.14 MiB).
The sum of measured call durations is 1,074.76 seconds; this is an observation
from this campaign, not an isolated performance benchmark.
The four previous spatial failures are resolved against the declared refinement
budget. Together with the preceding twelve passing cases, this supplies bounded
resolution evidence across the sixteen-case synthetic two-level grid.
It does not establish continuum error bounds, physical cooling accuracy,
multilevel convergence, cylindrical transport, or app admission.
