# Causal formal-sweep updates

Date: 30 November 2026.

## Problem and cause

Every cell in each directional sweep updates an entire matrix row and attenuates an entire incoming-source vector.
At that point, only source cells already crossed by the ray can contribute.
All unvisited source-vector entries are exactly zero by initialization and by the update order.
In simple terms, the solver repeatedly processes empty contributions.

Use source indices below the current cell on the forward sweep and above it on the reverse sweep.
Keep the local source contribution and its insertion after incoming attenuation unchanged.
The update order within the contributing range is unchanged.
This removes zero operations without changing the physical model, quadratures, convergence criteria, or dense linear solve.
It is a smaller change than introducing another matrix representation or an approximate operator.

## Checks

All 128 retained outputs remain byte-identical: 96 original uniform outputs, 16 fourth-power outputs at 256 cells, and 16 logarithmic outputs at 512 cells.
The new native regression checks weighted operator reciprocity and reflection on unequal depths with both vacuum boundary weights.
All seven Rust tests and eleven Python two-level tests pass.
`npm run typecheck`, `npm run typecheck:infrastructure`, `npm run build`, and `npm run check:site` pass.
The build retains its existing large-chunk warning.

The changed path was reviewed from zero incoming initialization through each visited source insertion and boundary flux accumulation.
It changes no input domain, public output schema, persisted data, network request, or external-data permission.
Byte identity supports compatibility for the checked cases; it does not establish new physical fidelity or resolve spatial failures.

## Timing method

The runner is `check_causal_sweep.py`.
It alternates the old and new executables over three repeats for each of 32-cell and 256-cell logarithmic cases.
Both cases use tau=1000, theta=1, epsilon=0.001, angular order 32 and frequency order 128.
Each paired output must be byte-identical.
Elapsed time includes native process startup; `/usr/bin/time -l` records child peak resident memory.
These measurements describe the stated cases on this machine, not an asymptotic or universal speed guarantee.
The summary and local raw manifest preserve timings, memory, executable identities, and retained-input hashes.

## Observed results

| Case | Old median seconds | New median seconds | Speedup |
| --- | ---: | ---: | ---: |
| short | 0.169137 | 0.131076 | 1.290 |
| long | 4.433405 | 2.660766 | 1.666 |

Maximum reported old child peak resident memory: 2310144 bytes.

Maximum reported new child peak resident memory: 2310144 bytes.

All timing-pair outputs match exactly. Raw manifest and all file identities are verified.
See [measurement evidence](summary.json). No TypeScript counterpart exists for this slab solver.
