# Delivered-target radial and time refinement

**Date:** 29 November 2026, Pacific time.
**Result:** All four declared cases pass the existing numerical temperature criterion.
**Physical qualification:** Open. App integration remains prohibited by unresolved applicable gates.

## Problem, cause, and correction

Copper missed the 0.05 K radial criterion at 128 cells.
Steel missed the time criterion at 0.00078125 s.
Both implementations rejected more than 128 radial cells.
This resource bound prevented the next copper refinement; it was not a physical limit.

The correction permits 256 radial cells in Python and Rust.
The delivered campaign uses 64, 128, and 256 cells with independently refined time steps.
Its time steps are 0.0015625, 0.00078125, and 0.000390625 s.
The equations, physical inputs, and 0.05 K criterion remain unchanged.
This is the smallest change that permits the required test without changing its acceptance standard.

## Results

Errors are maximum absolute differences between retained-time peak-temperature histories.
Each final error decreases from its preceding refinement difference.

| Case | Maximum temperature, K | Final radial difference, K | Final time difference, K |
| --- | ---: | ---: | ---: |
| copper-imposed | 310.603918403 | 0.00288757404 | 0.0296403091 |
| copper-delivered | 398.349603354 | 0.0101629307 | 0.0192108445 |
| stainless316-imposed | 317.070232246 | 2.74553713e-10 | 0.0462914413 |
| stainless316-delivered | 471.782357526 | 0.00016548382 | 0.0313334665 |

All independent energy audits pass.
They independently reconstruct stored energy and integrate the left-held source.
They retain the solver outlet ledger; they do not independently integrate internal coolant substeps.

## Provenance and reproduction

The campaign began from commit `5d05904` with the source edits now committed as `93bba2b`.
Its manifest records exact source hashes and retains source copies.
The evidence audit confirms every listed source copy and current source matches those hashes.
It also confirms command exit codes, summary hashes, input hashes, and case hashes.
The protocol existed before execution; its later commit is `3af241a`.

```sh
env OMP_NUM_THREADS=1 OPENBLAS_NUM_THREADS=1 \
 /Users/noahs/Developer/salamander-env/envs/moose/bin/python \
 scripts/run-target-foundation.py output/fresh-target-refinement --refine-delivered
```

Use a fresh output directory.
The recorded campaign is [campaign.json](../../../output/graduate-target-refinement-20261129/campaign.json).
The admission check is [evidence-audit.json](../../../output/graduate-target-refinement-20261129/evidence-audit.json).

Recorded SHA-256 values:

```text
45b7a8ce3eae2c2ce1eca3345ffbc9fa10d59c5eadd9e78447d49f9fb885af39  campaign.json
2b5b078421ee73dae6d87ef4b465bcf74992e0eabc5167b6ce3b2e0ec9a564f3  evidence-audit.json
```

## Checks and limits

- Rust unit tests: 6 passed.
- Engineering Python suite: 68 passed, including the new 256-cell regression.
- Rust/reference thermal comparison: 5 tests passed.
- Documentation and guide tests: 10 passed.
- Typecheck and production build passed. The build retains its existing large-chunk warning.
- Local protocol links, requirement IDs, seed uniqueness, and whitespace checks passed.

This closes the declared radial/time calculation in S-02.03 for these inputs.
It does not close source sampling, depth, coolant-cell, or structural convergence.
It does not establish film properties, support applicability, component life, or experimental accuracy.
The stress values remain sampled conditional elastic results.
The other physical gates, graduate assessments, and named independent human review remain open.
