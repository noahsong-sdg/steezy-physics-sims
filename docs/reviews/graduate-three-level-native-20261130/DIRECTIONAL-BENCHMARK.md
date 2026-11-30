# Directional field benchmark protocol

Declared before measurements on 30 November 2026.

The full formal-field derivative stores N by 2N values. A single directional derivative stores N values. A coupled iterative solver could use this operation, but no coupled solver is qualified by this benchmark.

Use 128, 512, and 2048 cells. Set total depth to 1000 with cell depths `1000*2*(i+1)/(N*(N+1))`; source is `0.2+sin(i)^2`. Local depth derivatives are `[0.3*d,-0.2*d]` and source derivatives are `[-0.4*S,0.1*S]`. Use direction `sin(0.7*(j+0.5))`, sixteen angular nodes, and 64 frequency nodes.

First compare complete nominal and directional vectors in an untimed preflight at each size. Require maximum nominal difference and nominal flux difference at most 2e-14; require maximum derivative difference and derivative flux difference at most 2e-12. The reference computes the full matrix and multiplies it by the direction. Retain failures.

Then run seven alternating pairs at each size in separate processes. Each measured process computes only its selected method. Report monotonic wall time and `/usr/bin/time -l` peak RSS. Preflight memory is excluded from timed-method comparisons. Compare all four output checksums with the preflight, using the same absolute limits. Preserve input identity, stdout, timing output, executable and source hashes, and a raw manifest. Timing is a local observation; disclose concurrent work. No speed or memory threshold is an acceptance requirement.

## Verified result

All three complete-vector preflights and all 42 timed calls pass. The process exits with code 0. The following medians use seven calls per method and size.

| Cells | Full time (s) | Directional time (s) | Full peak RSS (bytes) | Directional peak RSS (bytes) | Time ratio |
| --- | --- | --- | --- | --- | --- |
| 128 | 0.0539871 | 0.00662921 | 1884160 | 1589248 | 8.14 |
| 512 | 0.531679 | 0.00882563 | 5914624 | 1687552 | 60.2 |
| 2048 | 9.25566 | 0.0258019 | 69255168 | 1785856 | 359 |

The root cause of the full method's cost is its propagation and storage of all 2N local sensitivities at every cell. In simple terms, it calculates every input direction even when only one is needed. The directional method propagates only the requested combined change. This is suitable for testing an iterative linear solver because such a solver requests matrix-vector products. It is not a substitute when all matrix entries are required.

These are component timings, not full nonlinear-solver speedups. Repeated directional calls, convergence, and preconditioning costs remain unmeasured. Required build and type checks overlapped part of this local benchmark; no isolated-machine timing claim is made. Short calls include process launch overhead.

Verification checked all 135 raw manifest entries, five source identities, executable identity, three preflight error vectors, all 42 output comparisons, and every reported median. An initial independent verifier expected `/tmp` literally; the runner records its resolved `/private/tmp` path. Correcting that verifier expectation passed without changing campaign data. Source copies were archived after manifest verification and are identified separately by the summary hashes.

Raw evidence is in `/Users/noahs/Developer/plasma-private-data/slab-directional-paired-20261130`; see [the summary](directional-paired-summary.json). All 31 directional/component Rust tests pass. `npm run typecheck`, `npm run typecheck:infrastructure`, `npm run build`, and `npm run check:site` pass. The build retains its existing large-chunk warning. Python compilation and diff checks pass.

Next, derive and verify the complete coupled residual directional derivative against the qualified full Jacobian and independent perturbations. Only after that comparison should an iterative coupled solve be tested. The default solver, the five remaining spatial failures, physical qualification, and app admission are unchanged.
