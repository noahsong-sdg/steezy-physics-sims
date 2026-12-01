# Deep-steel split-control study

Date: 29 November 2026, Pacific time.

## Decision

All twelve native runs completed. No split setting passed the detector precision test.
Keep nuclear transport qualification and app integration closed.

The [prospective protocol](../../requirements/studies/S-02-TARGET.md) defines both stages.
Each setting uses two seeds, 3001 and 3101.
The pilot uses 5,000 histories per run. The follow-up uses 100,000 histories per run.
Both stages use 40 batches.
Repeated seeds across stages can share random histories. Do not pool the stages as independent replicates.

## Problem and controlled change

The preparation path fixed the OpenMC history split counter limit at 12.
This prevented a controlled comparison of that sampling parameter.
The revised preparation function accepts an explicit positive integer. Its default remains 12.
The comparison changes this counter limit to 12, 24, or 36.
It preserves geometry, materials, detector tallies, physical source, and weight-window bounds.

The counter accumulates requested split multiplicities along a particle lineage.
It is not a global particle count or a memory bound.
In simple terms, the control can stop further splitting before a particle reaches a deep detector.
This study tests that control without changing the physical problem.
A regression test checks the source and weight-window invariants.
Invalid limits fail before settings change.

## Results

Positive responses indicate sampled detector responses. They do not establish adequate precision.
Each entry below gives positive responses for the two seeds, out of 19 deep responses per seed.
Relative MCSE means Monte Carlo standard error divided by the estimated response.

| Counter limit | Pilot positives | Follow-up positives | Follow-up positive relative MCSE range |
| --- | --- | --- | --- |
| 12 | 0, 0 | 8, 7 | 81.6–100% |
| 24 | 0, 3 | 11, 11 | 41.2–100% |
| 36 | 4, 6 | 10, 13 | 62.6–100% |

Every setting passed zero of 19 detector pairs in both stages.
The unchanged test requires relative MCSE at most 10% in each run and five-combined-standard-error consistency between seeds.
A zero response has undefined relative MCSE. It does not establish zero physical response.

Follow-up wall times range from 4.93 to 5.69 seconds per run.
Peak resident memory ranges from 332.6 to 334.9 MB, using decimal units.
All runs use one OpenMP thread and the same native binary.
These small timing differences do not establish a performance ranking.

## Evidence checks

The retained evidence audits passed for both stages.
They check snapshot and input hashes, native binary identity, XML hashes, source identity, statepoint seeds, and history counts.
They also recompute seed decisions and positive-response counts.
They do not provide an independent transport implementation or an experimental validation.

- [Pilot campaign](../../../output/graduate-steel-splits-20261129/campaign.json).
- [Pilot audit](../../../output/graduate-steel-splits-20261129/evidence-audit.json).
- [Follow-up campaign](../../../output/graduate-steel-splits-100k-20261129/campaign.json).
- [Follow-up audit](../../../output/graduate-steel-splits-100k-20261129/evidence-audit.json).
- [Audit script](../../../output/graduate-steel-splits-100k-20261129/audit-evidence.py).

## Interpretation and next work

Higher counter limits increase the number of positive responses in some runs.
They do not solve the precision problem within this history budget.
The study does not identify the physical cause of any shielding benchmark discrepancy.
Sampling uncertainty remains too large for that inference.

Keep the default unchanged. Do not select a setting from positive-response counts alone.
Next, assess detector-response and energy-specific importance before another production campaign.
The current importance objective uses integrated fast-neutron flux rather than each foil reaction response.
Assess that mismatch, including low-energy capture, before spending more histories.
Declare the next comparison and its acceptance criteria before inspecting its results.

## Software checks

- `python -m unittest discover -s scientific/reactor-engineering -p test_steel_cadis_transport.py`: three tests passed.
- `npm run typecheck`: passed.
- `npm run typecheck:infrastructure`: passed.
- `npm run build`: passed, with the existing bundle-size warning.
- `npm run check:site`: passed. This checks built assets, not browser behavior.
- `git diff --check`: passed.

The test process reports duplicate OpenMC test-object IDs. The three assertions sets complete successfully.
No interface behavior changed in this report update.
