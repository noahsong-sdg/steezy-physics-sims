# Fine logarithmic slab resolution

Date: 30 November 2026. Status: campaign starting; no acceptance decision.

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
