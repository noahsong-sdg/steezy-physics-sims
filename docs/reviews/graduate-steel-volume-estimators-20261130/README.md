# Forward volume-estimator comparison

## Result and decision

The per-iteration estimator produces no negative detector increments in this replay.
The retained hybrid estimator produces two.
Both estimators fail every final-block detector/foil response check at the declared 10% limit.
Do not replace the default estimator or use these responses for adjoint normalization.

| Estimator | Negative detector/group increments | Final response checks passed | Maximum final-block difference |
| --- | ---: | ---: | ---: |
| Retained hybrid | 2/24500 | 0/20 | 371.243% |
| Per-iteration (`naive`) | 0/24500 | 0/20 | 383.067% |

Each positivity count covers 70 active iterations, five detectors, and 70 groups.
It does not test every source region in the full model.
Response differences use the last block as denominator.
The response blocks are iterations 41–60 and 61–80.

## Mechanism and controlled change

The previous stage trace locates negative estimates after a signed transport difference is divided by selected volume and added to a positive flat source.
The hybrid estimator uses simulation-averaged volume in those affected detector regions.
That volume need not equal the current iteration's sampled ray volume.
In simple terms, the correction and its divisor can describe different ray samples.
The native per-iteration estimator uses the current iteration's volume for this division.

This study changes only the native estimator setting to `naive`.
It copies the retained geometry, materials, physical source, group tally, mesh, ray distances, and sampling settings.
The audit compares the complete settings XML after removing only the estimator element.
No native patch or app change is needed.
The installed native executable runs the comparison.

The absence of negative detector increments supports the estimator mechanism under these conditions.
It does not prove a universal positivity guarantee, absence of estimator bias, or a converged solution.
The continued response drift remains unresolved.
Thus, changing the default now would not close the actual fidelity requirement.
The study leaves the production preparation path unchanged and retains both results.

## Execution and evidence

The new run uses 10000 rays, 80 batches, 10 inactive batches, seed 2601, and one thread.
It exits zero in 83.712 seconds with 274.4 MB peak resident memory, in decimal units.
The retained hybrid run exits zero with 274.1 MB peak resident memory.
These are individual observations, not timing or memory distributions.
No new hybrid replay is needed for this comparison.

- [Declared protocol](../../requirements/studies/S-02-VOLUME-ESTIMATORS.md)
- [Campaign and per-iteration responses](../../../output/graduate-steel-volume-estimators-20261130/campaign.json)
- [Evidence audit](../../../output/graduate-steel-volume-estimators-20261130/evidence-audit.json)
- [Audit script](../../../output/graduate-steel-volume-estimators-20261130/audit-evidence.py)
- [Native launch script](../../../output/graduate-steel-volume-estimators-20261130/run.py)

The audit checks native completion, input identities, the estimator-only change, and cumulative realization counts.
It reconstructs all signed increments and responses without clipping or discarding values.
The strict nonnegative block helper independently accepts the new increments and reproduces them exactly.
The audit recomputes the failed convergence decision separately from positivity.
Large statepoints and native logs remain local with hashes.
The scripts require these local files.

The audit disables automatic geometry-summary loading for statepoint reads.
It needs only tally arrays, filter IDs, and realization counts.
No measured speed or memory improvement is claimed for that read option.

## Verification and remaining work

Four iteration-block tests and four normalization tests pass.
The evidence audit passes; the physical convergence screen fails.
`npm run typecheck`, `npm run typecheck:infrastructure`, `npm run build`, and `npm run check:site` pass.
`git diff --check` passes.
The build retains its existing large-chunk warning.
No new browser checks occur because no app code changes.

A longer, independently sampled iteration study must resolve the remaining response drift and ray sensitivity.
Positivity, sampling uncertainty, source-iteration resolution, and physical benchmark agreement remain separate requirements.
Keep normalized-source CE comparisons and app admission closed.
S-02.05 remains open.
