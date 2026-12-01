# Forward response with the balanced air candidate

## Question and controlled change

Does the balanced air candidate resolve the retained detector-response drift?
The [generation study](../graduate-steel-mgxs-generation-20261130/README.md) establishes missing outgoing air samples and exports a balanced candidate.
It does not establish that those missing samples cause the detector drift.

Use the [predeclared comparison](../../requirements/studies/S-02-CANDIDATE-FORWARD.md).
Change only the library reference in the material XML.
The candidate changes the complete air dataset and preserves the six other datasets and group boundaries exactly.
Keep geometry, physical source, tallies, meshes, transport distances, PRNG sampling, and estimator `naive` unchanged.
Use 5000 rays per batch, 400 batches, 100 inactive batches, and seeds 2601 and 2602.
Run sequentially with one thread and the same native executable.

Require positive finite block responses and preserve every signed iteration increment.
The last two 100-iteration blocks and independent final seed blocks retain the existing 10% screen.
The candidate/original response difference is a separate input-sensitivity comparison, not a convergence acceptance test.

## Results

Both native runs exit zero with no negative detector/group increments.

| Quantity | Seed 2601 | Seed 2602 |
| --- | --- | --- |
| Elapsed time | 197.792 s | 180.236 s |
| Maximum resident memory | 274.809 MB | 274.563 MB |
| Final-block checks passed | 2 of 20 | 0 of 20 |
| Maximum block difference | 198.247% | 99.448% |
| Maximum final-response change from original library | 0.01063% | 0.01067% |

Only three of twenty between-seed comparisons pass.
The maximum between-seed difference is 63.332%.
The combined screen fails.

The original-library block maxima are 198.242% and 99.448%; its seed maximum is 63.332%.
The candidate does not resolve the retained response drift under this budget.
Its final response changes are much smaller than the unresolved block and seed differences.
This does not establish that air data are irrelevant in other observables or regimes.
Keep normalized-source CE work and app integration closed.
Elapsed times are single observations rather than controlled speed measurements.

## Descriptive iteration profile

After the declared screens fail, inspect the concentration of scores inside each block.
This is a post-hoc diagnosis, not another acceptance test.
For each response, divide the largest iteration score by the sum of all 100 block scores.
Also count the largest scores required to supply half of that sum.
Neither number is an independent sample count or a statistical confidence measure.

For seed 2601, batch 385 supplies 52.948% of the final-block response at cell 308 for `nb93_irdff_rr`.
For seed 2602, batch 320 supplies 60.727% of the final-block response at cell 331 for `nb93_irdff_rr`.

A single score supplies over half of these block responses.
This establishes score concentration and prevents interpreting all block changes as a smooth source-development curve.
It does not identify the responsible native track or prove that source development is complete.
The next diagnosis should trace the large fast-response scores and their integration paths.
Additional inactive batches alone would not establish adequate sampling of those contributions.

The [profile script](../../../output/graduate-steel-candidate-forward-20261130/profile-iterations.py) verifies statepoint hashes and response means.
The [profile record](../../../output/graduate-steel-candidate-forward-20261130/iteration-profile.json) retains every target and block.


## Audit and limits

The independent audit verifies the candidate generation identity and all-material balance before interpreting responses.
It checks native completion, input hashes, group ordering, and the exact single XML-reference change.
It reconstructs signed increments from all 300 active statepoints in each run.
Independent differences of cumulative sums verify the response-block arithmetic.
The audit recomputes block, seed, and combined decisions without changing their limits.

A bookkeeping pass does not establish physical accuracy or a suitable generation spectrum.
Neither library comparison nor two seeds can establish a general uncertainty distribution.
The candidate retains open spectral-weighting, data-precision, group, mesh, and physical benchmark requirements.
No default library or app result changes.

## Evidence and verification

- [Launcher](../../../output/graduate-steel-candidate-forward-20261130/run.py).
- [Campaign](../../../output/graduate-steel-candidate-forward-20261130/campaign.json).
- [Independent audit](../../../output/graduate-steel-candidate-forward-20261130/audit-evidence.py).
- [Audit result](../../../output/graduate-steel-candidate-forward-20261130/evidence-audit.json).
- [Original-library comparison](../../../output/graduate-steel-candidate-forward-20261130/comparison.json).

Native logs, XML, libraries, and statepoints remain local with recorded hashes.
Do not overwrite retained run directories.
The same scientific Python environment can rerun the audit without native transport.

The separate [manifest fix](../graduate-library-provenance-20261130/README.md) records replacement-library identities correctly in the reusable runner.
Its eighteen focused tests pass.
`npm run typecheck`, `npm run typecheck:infrastructure`, `npm run build`, and `npm run check:site` pass.
The build retains its existing large-chunk warning.

The independent evidence audit and descriptive profile checks pass.
Four `test_steel_iteration_blocks.py` tests and four `test_steel_forward_response.py` tests pass through unittest discovery.
Python commands use `/Users/noahs/Developer/salamander-env/envs/moose/bin/python`.
`git diff --check` passes.
