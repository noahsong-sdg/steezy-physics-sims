# Native point-source mapping diagnostic

**Date:** 30 November 2026, Pacific time.\
**State:** Both native runs complete; independent mapping audit passes. Physical source convergence remains open.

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
The two-iteration comparison checks exact tally sums and sums of squares against the installed executable.
It changes only iteration controls in both copies of the retained input.
It does not change physical source coordinates or select a source position by detector agreement.
This is preferable to shifting the source before knowing which region receives it.

These inputs belong to the isotropic multigroup importance surrogate.
They do not restore the original continuous-energy angle–energy source correlations or qualify the benchmark.
The mapped-cell bounding box is a support bound, not an exact volume, source centroid, or detector error estimate.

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

## Native result and interpretation

The ray-refinement campaign finishes before either diagnostic run starts.
Both shortened runs exit zero with the same XML and seed 2601.
The diagnostic produces one record for each of 36 point-source components.
Every component maps to public cell 10, native base region 9, and mesh bin 1104.
Cell 10 is void, with region `(-1 12 -7)` in the retained geometry.
The exact native lookup direction is (+1,0,0).

The source-support bounding box is approximately:

| Coordinate | Lower bound, cm | Upper bound, cm |
| --- | ---: | ---: |
| x | -1.5 | 0 |
| y | -1.828889 | 0 |
| z | -1.5 | 1.5 |

The calculated x upper bound differs from zero by about 3.6e-15 cm at the mesh boundary.
This small arithmetic difference is not evidence of a macroscopic gap.
The support itself is clipped by the cylindrical cell; it does not fill this whole box.
The emitting region therefore has finite spatial extent on one side of the point.
This verifies the source representation selected by the native lookup.
It does not quantify the resulting detector bias or establish that a different representation would pass.

Python probes at y=-1e-8 and +1e-8 cm identify cells 10 and 1 respectively.
These probes document the nearby material interface; they do not change the physical source or reproduce native directed lookup.
The native observation is the evidence for the exact boundary selection.

All final `deep_group_flux` tally sums and sums of squares match the installed control exactly in this two-iteration test.
The independent audit checks source coordinates, unchanged physical settings, native completion, all retained input and output hashes, and the restored native checkout.
It verifies mesh-bin indexing and derives the support bounds from the mesh and mapped cell.
The [campaign](../../../output/graduate-steel-point-mapping-20261130/campaign.json) and [audit result](../../../output/graduate-steel-point-mapping-20261130/evidence-audit.json) retain these observations.

The next source study must refine spatial representation at fixed physical coordinates and retain a separate sampling check.
Total source normalization alone cannot establish the correct source shape.
Keep source, transport, and app admission open.

The final repository typechecks, build, and site check pass after native comparison and audit.
All local review links exist, and `git diff --check` passes.
The existing large-chunk warning remains.
No app behavior changes or new browser runtime check occurs.
