# Origin of the batch-384 upstream flux jump

## Result

The [declared replay](../../requirements/studies/S-02-FLUX-ORIGIN.md) exits zero.
All 300 active cumulative detector tally arrays equal the retained candidate arrays exactly.
The independent audit passes.
It decodes 220785 diagnostic segments and checks all active segments in the three selected regions.
The logging threshold applies only outside these selected regions.

One ray, 348, supplies almost the entire signed angular-flux-loss sum in each region:

| Native region | Active segments | Ray 348 share | Final group-0 flux |
| --- | --- | --- | --- |
| 9519 | 63 | 99.999476% | 1.09005e-3 |
| 9521 | 64 | 99.999367% | 5.53628e-4 |
| 10159 | 104 | 99.999490% | 9.62797e-5 |

These shares describe one iteration, not confidence or independent sample counts.
The normalized segment losses equal the native transport deltas within relative tolerance 1e-12.
The normalized segment lengths equal the native iteration-volume fractions within the same tolerance.
The source-addition formula reproduces each final flux.
Each final flux equals the old flux used in the retained batch-385 source audit exactly.

## Source-connected path

Earlier on ray 348's recorded path, a source-bearing void segment raises angular flux from 0.00563756 to 1.83601713.
Its local source is 1.00000012, and its length is 1.83037933 cm.
Its entry position is approximately (-1.12809, -1.82889, -0.693331) cm.
The direction is approximately (0.0215070, 0.999186, 0.0341373).
The audit verifies that this source event precedes the selected-region segments.

This establishes a rare source-connected ray behind the selected batch-384 flux jump.
The next iteration transfers that flux into same-group scattering sources.
Those sources then feed the retained batch-385 detector spike.
This chain explains the selected event through observed transport and source updates.
The source-addition formula passes its arithmetic check.
It does not establish that all detector discrepancies have this cause.
It does not establish a native solver defect, physical benchmark agreement, or source convergence.

The source-connected path indicates a sampling problem that merits a controlled test.
Assess source-to-detector angular sampling and an independent continuous-energy calculation before accepting the response.
Do not use more inactive batches as a substitute for this check.
Keep the physical source and existing acceptance budgets unchanged.

## Void arithmetic and limits

The initial audit assumes that every segment updates the stored angular-flux-loss field.
Native void transport does not update that field; it can retain a previous material segment's value.
The corrected audit treats this field as unavailable for voids.
It checks void outgoing flux using incoming flux plus local source times segment length.
It keeps the float32 attenuation check for nonvoid segments.
Two regression tests cover stale void loss and nonvoid attenuation.
The native replay does not need to repeat for this analysis correction.

The thresholded records outside the selected regions do not establish complete ray trajectories.
The source witness establishes record order, not full geometric continuity across omitted segments or boundary events.
The complete segment table remains local, with its hash in the audit record.
No app result, solver default, physical source, or acceptance limit changes.

## Evidence and checks

- [Launcher](../../../output/graduate-steel-flux-origin-20261130/run.py) and [campaign](../../../output/graduate-steel-flux-origin-20261130/campaign.json).
- [Native ray patch](../../../output/graduate-steel-flux-origin-20261130/ray-instrumentation.patch).
- [Independent audit](../../../output/graduate-steel-flux-origin-20261130/audit-evidence.py) and [result](../../../output/graduate-steel-flux-origin-20261130/evidence-audit.json).
- [Decoder and arithmetic checks](../../../output/graduate-steel-flux-origin-20261130/messages.py) and [regression tests](../../../output/graduate-steel-flux-origin-20261130/test_messages.py).

The audit checks all reference and replay statepoint hashes, XML identities, and candidate-library identity.
Both native source files are restored after building.
The installed executable is unchanged.
Raw logs, native binaries, source copy, segment table, and HDF5 files remain local.

Five study regression tests pass.
The study Python files pass `python -m py_compile`.
`npm run typecheck`, `npm run typecheck:infrastructure`, `npm run build`, and `npm run check:site` pass.
The build retains its existing large-chunk warning.
The native patches retain blank context lines required by their recorded hashes.
