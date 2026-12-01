# Emitting-region track coverage

**Date:** 30 November 2026, Pacific time.\
**Result:** Smaller source boxes receive fewer active track segments; the finest case misses the source in over half its active iterations.\
**Admission:** Coverage diagnosis only. Source, detector, and physical acceptance remain open.

## Question and observation path

The [local meshes](../graduate-steel-source-spatial-20261130/README.md) reduce the numerical emitting volume without moving the input point.
Preparation checks do not show how often active tracks cross that volume.
The [protocol](../../requirements/studies/S-02-SOURCE-COVERAGE.md) therefore declares a separate coverage study.

A read-only native observation runs after newly discovered source regions are finalized and before track lengths are normalized.
It records discovered emitting regions, cumulative active-segment hits, and current-iteration active track length.
Native batch reset clears the iteration length; cumulative segment counts remain available for differencing.
A discovered region can have zero current active length.
A segment count is not a count of independent rays or physical neutrons.

The study uses the three source meshes, two seeds, 5000 rays, 80 iterations, 10 inactive iterations, PRNG, the naive estimator, and one thread.
All seven native runs execute sequentially.
The final run is an installed-executable control for h=1 cm and seed 2601.
Physical inputs, ray source, and transport distances stay fixed.

## Active-iteration results

Each row contains 70 active iterations.

| h, cm | Seed | Iterations with zero source track | Active source segments | Total source track length, cm |
| --- | ---: | ---: | ---: | ---: |
| 1 | 2601 | 0/70 | 607 | 602.584 |
| 1 | 2602 | 0/70 | 659 | 648.368 |
| 0.5 | 2601 | 7/70 | 153 | 74.730 |
| 0.5 | 2602 | 8/70 | 150 | 77.209 |
| 0.25 | 2601 | 38/70 | 42 | 11.126 |
| 0.25 | 2602 | 39/70 | 37 | 11.110 |

All six diagnostic runs have positive total responses in all 20 cell/foil cases and no negative group increments.
Their largest single-iteration detector-response shares range from 10.407% to 26.618%.
These concentration values do not establish uncertainty or convergence.
Zero track in one numerical iteration does not mean that the physical neutron source switches off.
Source iteration also reuses scattering sources from the previous flux estimate.

## Geometric explanation, assessed after the runs

For uniform, isotropic stationary tracks, the positive inward directional cosine averaged over all directions is 1/4.
This follows from integrating the positive cosine over the unit sphere and dividing by 4π.
For total track length L, domain volume D, and source surface area A, expected entries are LA/(4D).
Tracks that start their active phase inside the source add N times source volume divided by D, where N is the number of active-phase starts.
This expectation does not require independent segments and does not specify their variance.

The source box has sides 2h, h, and 2h, so A=16h² and source volume is 4h³.
The expected entry count therefore scales as h²; expected track length inside scales as h³.
The small active-start contribution also scales as h³.
For these settings, expected active segment counts including starts are approximately 640.649, 160.097, and 40.016.
The observed counts are consistent in scale with that geometric explanation.
No statistical agreement test, fitted coefficient, or new acceptance threshold is introduced.

This explains why halving h can require roughly four times as many rays just to retain the expected entry count.
That planning rule does not preserve independent information or guarantee detector precision.
Blindly increasing a uniform-ray calculation can become costly as a localized source shrinks.
A more suitable source-treatment or variance-reduction method should be assessed before a large coupled campaign.
A good source-volume estimate alone cannot establish a good deep-detector response.

## Audit, evidence, and limits

All seven native exit codes are zero.
The independent audit verifies inputs, unchanged physical settings, effective run controls, all 490 active statepoint hashes, signed increments, response arithmetic, and coverage records.
It checks cumulative-counter monotonicity, current track lengths, zero-track counts, and total active hits independently.
For the installed control and its instrumented replay, all 70 active tally sums and sums of squares match exactly.
The native source checkout is restored and clean; the installed executable remains unchanged.

- [Native build driver](../../../output/graduate-steel-source-coverage-20261130/build.py), [build record](../../../output/graduate-steel-source-coverage-20261130/build.json), and [read-only patch](../../../output/graduate-steel-source-coverage-20261130/instrumentation.patch).
- [Launcher](../../../output/graduate-steel-source-coverage-20261130/run.py) and [campaign](../../../output/graduate-steel-source-coverage-20261130/campaign.json).
- [Coverage decoder](../../../output/graduate-steel-source-coverage-20261130/messages.py) and [tests](../../../output/graduate-steel-source-coverage-20261130/test_messages.py).
- [Independent auditor](../../../output/graduate-steel-source-coverage-20261130/audit-evidence.py) and [audit result](../../../output/graduate-steel-source-coverage-20261130/evidence-audit.json).

Raw native binaries, logs, XML, and statepoints remain local with recorded hashes.
The audit requires those retained files.
The hashed native patch preserves blank context lines that Git reports as trailing whitespace.
These bytes remain unchanged as scientific input.

Four coverage-decoder tests pass for cumulative differencing, missing/duplicate/stale/reordered records, nonfinite or inconsistent values, and decreasing counters.
The independent evidence audit passes.
The shortened 80/10 campaign does not replace the existing 400/100 block and seed criteria.
No confidence interval, effective sample count, physical validation, source spatial convergence, or app admission follows from this study.

## Final repository checks

`npm run typecheck`, `npm run typecheck:infrastructure`, `npm run build`, and `npm run check:site` pass.
All local review links exist; working-tree `git diff --check` passes.
The native patch's preserved blank context lines produce the documented staged whitespace warnings.
The existing large-chunk warning remains.
The separate source-shape lesson review records four unit tests and eight desktop/phone browser tests; these do not establish learner mastery.
