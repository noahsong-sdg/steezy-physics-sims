# Native point-source mapping diagnostic

**Date:** 30 November 2026, Pacific time.\
**State:** Isolated diagnostic built; transport comparison pending.

## Question and execution path

The retained forward importance surrogate specifies a point at (0,0,0) cm.
This is on the y=0 material boundary.
The earlier flux-origin audit observes a source-bearing void path below this boundary.
Python's geometry lookup at the exact surface does not establish the native directed lookup result.
This observation merits a mapping check; it does not establish a solver defect or detector bias.

Native `convert_external_sources` locates the point with lookup direction (+x), then stores the source index under a base-region and mesh-bin key.
When that finite region is discovered, `apply_external_source_to_source_region` adds the source strength and energy probabilities to it.
The fixed-source tally normalization later accounts for the estimated emitting volume.
Thus, the point-input coordinate does not by itself prove a spatially resolved point-source calculation.

The [protocol](../../requirements/studies/S-02-POINT-SOURCE-MAPPING.md) fixes a read-only observation after native lookup.
The patch records public cell, base region, mesh bin, coordinates, and lookup direction.
The prepared two-iteration comparison will check exact tally sums and sums of squares against the installed executable.
It changes only iteration controls in both copies of the retained input.
It does not change physical source coordinates or select a source position by detector agreement.
This is preferable to shifting the source before knowing which region receives it.

These inputs belong to the isotropic multigroup importance surrogate.
They do not restore the original continuous-energy angle–energy source correlations or qualify the benchmark.
A mapped-cell bounding box will be a support bound, not an exact volume, source centroid, or detector error estimate.

## Preparation evidence

- [Build driver](../../../output/graduate-steel-point-mapping-20261130/build.py) and [build record](../../../output/graduate-steel-point-mapping-20261130/build.json).
- [Read-only native patch](../../../output/graduate-steel-point-mapping-20261130/instrumentation.patch).
- [Prepared comparison](../../../output/graduate-steel-point-mapping-20261130/run.py) and [independent auditor](../../../output/graduate-steel-point-mapping-20261130/audit-evidence.py).
- [Mapping decoder](../../../output/graduate-steel-point-mapping-20261130/messages.py) and [synthetic tests](../../../output/graduate-steel-point-mapping-20261130/test_messages.py).

The isolated native build succeeds.
The native checkout is restored and clean; the installed executable is unchanged.
Three decoder tests pass for fields, missing/duplicate/stale records, nonfinite values, and changed lookup direction.
Python compilation checks pass for the build, run, and audit scripts.
`npm run typecheck`, `npm run typecheck:infrastructure`, `npm run build`, and `npm run check:site` pass.
The existing large-chunk warning remains.
The hashed native patch preserves blank context lines that Git reports as trailing whitespace.
Those bytes are retained as scientific input; they are not a production source edit.

The comparison driver requires the current ray-refinement campaign to finish first.
No native comparison or mapping result is claimed at this checkpoint.
Keep source, transport, and app admission open.
