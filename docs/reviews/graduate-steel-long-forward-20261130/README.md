# Longer steel forward iteration study

## Question and method

Does a longer solve resolve detector response drift with the per-iteration volume estimator?
The earlier 80-batch study removes observed negative increments but fails its response convergence screen.
The numerical stage of the negative estimates is known; a general convergence remedy is not established.

Use the [predeclared protocol](../../requirements/studies/S-02-LONG-FORWARD.md).
Both runs use 5000 rays per batch, 400 batches, 100 inactive batches, and estimator `naive`.
Run seeds 2601 and 2602 sequentially with one thread.
Keep geometry, materials, source, groups, meshes, and transport distances unchanged.
Recover signed iteration scores from every active statepoint without clipping.
Compare the final two 100-iteration response blocks against the unchanged 10% limit.
Compare final blocks between seeds against the same limit.
These comparisons are resolution screens, not statistical confidence intervals.

## Results

| Quantity | Seed 2601 | Seed 2602 |
| --- | --- | --- |
| Native exit code | 0 | 0 |
| Native elapsed time | 211.712 s | 201.851 s |
| Maximum resident memory | 273.908 MB | 270.500 MB |
| Negative detector/group increments | 0 | 0 |
| Final-block response checks passed | 2 of 20 | 0 of 20 |
| Maximum final-block relative difference | 198.242% | 99.448% |

Only three of twenty final responses pass the between-seed screen.
The maximum between-seed difference is 63.332%.
The combined screen fails.

The audit passes input hashes, statepoint identities, group ordering, cumulative reconstruction, and independent block arithmetic.
It also verifies unchanged physical inputs and recomputes every acceptance decision.
An audit pass establishes evidence integrity; it does not establish physical or numerical acceptance.

## Interpretation and limits

More iterations at this ray count do not establish converged forward detector responses.
The result rejects this declared run budget as sufficient.
It does not prove that iteration count alone causes the remaining discrepancy.
Ray count, spatial resolution, energy groups, and solver behavior remain separate questions.
The two seeds do not establish a probability distribution or an uncertainty interval.

The per-iteration estimator avoids observed negative increments in these runs.
This observation does not justify changing the default preparation method.
Do not construct admitted normalized adjoint sources from these unresolved responses.
Do not connect these results to the app.
Deep continuous-energy sampling and the physical shielding discrepancy remain open.

## Retained evidence and reproduction

- [Launcher](../../../output/graduate-steel-long-forward-20261130/run.py).
- [Campaign and response arrays](../../../output/graduate-steel-long-forward-20261130/campaign.json).
- [Independent audit](../../../output/graduate-steel-long-forward-20261130/audit-evidence.py).
- [Audit result](../../../output/graduate-steel-long-forward-20261130/evidence-audit.json).

Native logs and statepoints remain local under the same output directory.
The campaign records their hashes and the exact native executable identity.
The scripts use existing retained XML and response data; they do not download missing inputs.
Run the audit with the recorded scientific Python environment.
Do not rerun the launcher over retained evidence.

## Verification

The evidence audit passes for both completed native runs.
The following checks pass:

- `python -m unittest discover -s scientific/reactor-engineering -p test_steel_iteration_blocks.py`: four tests.
- `python -m unittest discover -s scientific/reactor-engineering -p test_steel_forward_response.py`: four tests.
- `npm run typecheck`.
- `npm run typecheck:infrastructure`.
- `npm run build`, with the existing large-chunk warning.
- `npm run check:site`.
- `git diff --check`.

Python checks use `/Users/noahs/Developer/salamander-env/envs/moose/bin/python`.
No simulator behavior or public data format changes.
