# Source normalization and signed iteration scores

## Result

Direct source normalization does not resolve the observed detector-response drift in this replay.
Its factor ranges from 0.1532744 to 0.1666312 across active batches.
Removing that directly applied factor leaves a maximum final-block response change of 361.812%.
The original normalized change is 371.243%; both exceed the unchanged 10% screen.
This is a signed diagnostic, not acceptance of the forward spectrum.

The original per-iteration nonnegative-spectrum check fails.
Two iteration scores in detector cell 308, energy group 69, are negative.
That group spans 6.0655–20 MeV.

| Batch | Signed cell-integrated group score | Cumulative group sum |
| --- | ---: | ---: |
| 67 | -2.7476210e-10 | 7.8434430e-8 |
| 73 | -7.2607611e-11 | 8.1151887e-8 |

These decreases are not ordinary subtraction roundoff at the observed cumulative scale.
Do not clamp or discard them.
Their native origin remains unresolved.

## Controlled diagnostic

The [protocol](../../requirements/studies/S-02-SOURCE-NORMALIZATION.md) adds read-only observations in `random_ray_tally`.
The diagnostic records the computed source factor, source-region volume, region identity, and cumulative hits for each active batch.
The replay changes only output requests to write every active-batch statepoint.
All four previously retained cumulative tally sums match exactly.
The native source is restored after building; the installed executable is unchanged.

One source region, index 27, remains present throughout active batches.
Its fractional volume ranges from 2.2460455e-6 to 2.4417720e-6.
The factor times fractional volume stays between 3.742612375302315e-7 and 3.742612375302316e-7.
This agrees with inverse-volume normalization for this single-source configuration.
It does not qualify the source-volume estimate itself.

The source inspection and numerical observations do not establish a native normalization defect.
The directly unscaled response still contains all source-history and iteration effects.
The diagnostic removes only the factor applied to that iteration's output score.
It cannot remove normalization effects already propagated through transport history.

## Failure handling and analysis

The normal analysis rejects decreasing cumulative nonnegative flux sums.
It stops after transport and leaves the campaign status failed.
This enforces the declared spectrum requirement rather than hiding the negative scores.
The recorded native exit code remains zero.

A separately documented signed diagnostic retains finite negative increments for inspection.
It recomputes all source factors, statepoint increments, response contractions, and block differences.
Scale removal and reconstruction checks pass.
The signed result cannot pass the original nonnegative requirement or authorize CE or app integration.
This preserves the observed evidence without changing the physical acceptance criteria.

- [Original failed campaign](../../../output/graduate-steel-source-normalization-20261130/campaign.json)
- [Signed diagnostic and identities](../../../output/graduate-steel-source-normalization-20261130/signed-diagnostic.json)
- [Signed analysis script](../../../output/graduate-steel-source-normalization-20261130/analyze-signed.py)
- [Native patch](../../../output/graduate-steel-source-normalization-20261130/instrumentation.patch)
- [Native source identities](../../../output/graduate-steel-source-normalization-20261130/instrumentation.json)

Large binaries, statepoints, and logs remain local with recorded identities.
The scripts require these local files for reproduction.

## Verification and next work

Four normalization diagnostic tests and four adjacent iteration-block tests pass.
They cover missing and duplicate batches, malformed values, source identity, signed-input rejection, and scale reconstruction.
`npm run typecheck`, `npm run typecheck:infrastructure`, `npm run build`, and `npm run check:site` pass.
`git diff --check` and the native patch application check pass.
The build retains its existing large-chunk warning.
No app code changes or new browser checks occur.

Next, trace the negative iteration score through native source update, transport, and stabilization stages.
The detector-response drift also requires a longer or better-resolved source-iteration comparison after that diagnosis.
Do not interpret a global miss rate or positive cumulative average as evidence of positive, converged iteration spectra.
S-02.05 and app admission remain open.
