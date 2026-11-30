# Fourfold ray-sampling comparison

**Date:** 30 November 2026, Pacific time.\
**Result:** Both runs complete; the combined convergence screen fails.\
**Decision:** Keep transport qualification and app integration open.

## Controlled comparison

The [protocol](../../requirements/studies/S-02-RAY-REFINEMENT.md) increases rays per iteration from 5000 to 20000.
Both runs retain 400 iterations, 100 inactive iterations, PRNG sampling, the naive estimator, and the balanced candidate library.
The geometry, materials, physical source XML, detector definitions, source-region mesh, and transport distances are unchanged.
Seeds 2601 and 2602 run sequentially with one thread.
The prior 5000-ray runs remain intact.

## Results

Each block check compares the last two 100-iteration response means.
The relative difference is the absolute change divided by the final block response.
The inherited limit remains 10% for each of 20 cell/foil cases.

| Seed | Negative group increments | Block checks passed | Largest block difference | Wall time, s | Peak resident memory, decimal MB |
| --- | ---: | ---: | ---: | ---: | ---: |
| 2601 | 0 | 0/20 | 1978.104% | 746.942 | 272.695 |
| 2602 | 0 | 1/20 | 75.135% | 701.788 | 274.530 |

Zero of 20 final-block seed comparisons pass the same 10% limit.
Their largest relative difference is 357.926%, using seed 2602 as the denominator.
The absence of negative increments does not establish adequate sampling.
All response means are positive, but the required stability screens fail.

Against the same-seed 5000-ray final blocks, maximum absolute relative changes are 118.339% and 94.135%.
Those controls also fail convergence; agreement with them would not establish accuracy.
The timing and memory values are individual observations, not controlled performance estimates.
This comparison does not establish a general monotonic relation between ray count and error.
It establishes that this fourfold increase is insufficient under the retained settings.

## Score concentration

A post-hoc profile retains every block and cell/foil case.
For seed 2601, iteration 276 supplies 90.119% of the middle-block Nb93 response in cell 398.
The largest single-iteration share in its final block is 26.119%.
For seed 2602, iteration 326 supplies 42.707% of the final-block Nb93 response in cell 331.
These are concentration diagnostics, not confidence intervals or independent sample counts.
No new native path trace identifies the cause of these particular events.
Do not assume that every event follows the previously traced source-connected path.

## Audit and remaining work

The independent audit verifies all 600 statepoint hashes, native completion, input hashes, group ordering, and signed increments.
It reconstructs response blocks both from iteration increments and from differences of cumulative sums.
It recomputes all block, seed, and combined decisions.
It verifies that ray count is the only settings difference from the balanced 5000-ray control for each seed.
The separate profile audit reproduces retained block means and checks nonnegative response increments.

The [point-source mapping diagnostic](../graduate-steel-point-mapping-20261130/README.md) examines a distinct source-representation issue.
Source-region spatial convergence, energy-group and mesh effects, continuous-energy detector precision, and physical benchmark agreement remain open.
Do not extend run length or use a different estimator as a substitute for checking these requirements.

## Retained evidence and checks

- [Campaign](../../../output/graduate-steel-ray-refinement-20261130/campaign.json).
- [Independent audit](../../../output/graduate-steel-ray-refinement-20261130/audit-evidence.py) and [audit result](../../../output/graduate-steel-ray-refinement-20261130/evidence-audit.json).
- [5000-ray comparison](../../../output/graduate-steel-ray-refinement-20261130/comparison.json).
- [Profile script](../../../output/graduate-steel-ray-refinement-20261130/profile-iterations.py) and [profile result](../../../output/graduate-steel-ray-refinement-20261130/iteration-profile.json).

Native logs, XML, cross sections, and statepoints remain local with recorded hashes.
The audit requires those retained local files.
Both native exit codes are zero; the independent audit and profile checks pass.
Four `test_steel_forward_response.py` and four `test_steel_iteration_blocks.py` tests pass through unittest discovery.
These software and arithmetic results do not convert the failed scientific screen into a pass.

`npm run typecheck`, `npm run typecheck:infrastructure`, `npm run build`, and `npm run check:site` pass at the final gate.
The review's local evidence links exist; `git diff --check` passes.
The build retains its existing large-chunk warning.
No app behavior changes or new browser runtime check occurs.
