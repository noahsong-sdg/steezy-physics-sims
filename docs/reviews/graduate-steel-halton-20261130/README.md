# Controlled randomized Halton sampling

## Question and execution path

Does a different integration-ray sampling rule resolve the retained forward-response drift?
The native `RandomRay::initialize_ray` selects the numerical sampling method.
The Halton path samples box position and direction with a randomized five-dimensional sequence.
It does not change the physical neutron source, interaction data, or boundary conditions.
The retained geometry uses the uniform box and isotropic directions required by this path.

The [protocol](../../requirements/studies/S-02-HALTON.md) changes only `sample_method` to `halton`.
Both seeds retain 5000 rays per batch, 400 batches, 100 inactive batches, and estimator `naive`.
Run seeds sequentially with one thread and the same native binary.
All twenty detector/foil targets retain the 10% block and seed limits.
This tests a specific numerical hypothesis without changing the physical benchmark or its acceptance threshold.

## Results

Both native runs exit zero. Neither run has negative detector/group increments.

| Quantity | Seed 2601 | Seed 2602 |
| --- | --- | --- |
| Elapsed time | 190.458 s | 184.620 s |
| Maximum resident memory | 272.122 MB | 272.237 MB |
| Block checks passed | 3 of 20 | 1 of 20 |
| Maximum block difference | 92.025% | 50.418% |
| Source-region miss rate | 0.2022% | 0.1997% |

Only 1 of twenty between-seed comparisons passes.
The maximum between-seed difference is 88.654%.
The combined screen fails.

The PRNG controls have maximum block differences of 198.242% and 99.448%.
Their maximum between-seed difference is 63.332%.
Halton reduces the two observed maximum block differences, but its maximum between-seed difference is larger.
This does not establish a generally better or converged estimator.
Do not replace the default sampling method or admit these results to the app.

Elapsed times are single observations, not a controlled speed benchmark.
Repository and browser checks ran during part of this campaign.
No causal speed improvement is inferred from these elapsed times.
Memory remains close to the retained PRNG runs.


## Evidence and limits

The audit checks native completion, the effective sampling-method log, input hashes, and unchanged model XML.
It verifies control settings against the retained PRNG campaign hashes.
It reconstructs signed increments and responses from all active statepoints.
Independent differences of cumulative sums verify block-response arithmetic.
The comparison records elapsed time, resident memory, and source-region miss rates.

A source-region miss rate measures numerical track coverage, not detector-response precision.
Two seeds cannot establish a general variance reduction or a confidence interval.
This comparison does not close ray-count, group, mesh, adjoint, or physical shielding requirements.
No default preparation setting changes.

Retained evidence:

- [Launcher](../../../output/graduate-steel-halton-20261130/run.py).
- [Campaign](../../../output/graduate-steel-halton-20261130/campaign.json).
- [Audit](../../../output/graduate-steel-halton-20261130/audit-evidence.py).
- [Audit result](../../../output/graduate-steel-halton-20261130/evidence-audit.json).
- [PRNG comparison](../../../output/graduate-steel-halton-20261130/comparison.json).

Native logs and statepoints remain local with hashes in the campaign.
Do not overwrite the retained run directories.
The launcher rejects an existing campaign before writing another result.

## Verification

- The independent evidence audit passes for both completed runs.
- `python -m unittest discover -s scientific/reactor-engineering -p test_steel_iteration_blocks.py`: four tests pass.
- `python -m unittest discover -s scientific/reactor-engineering -p test_steel_forward_response.py`: four tests pass.
- `npm run typecheck`: pass.
- `npm run typecheck:infrastructure`: pass.
- `npm run build`: pass, with the existing large-chunk warning.
- `npm run check:site`: pass.
- `git diff --check`: pass.

Python checks use `/Users/noahs/Developer/salamander-env/envs/moose/bin/python`.
The separate Tutorial 7 change has its own [learning review](../graduate-ray-sampling-lesson-20261130/README.md).
