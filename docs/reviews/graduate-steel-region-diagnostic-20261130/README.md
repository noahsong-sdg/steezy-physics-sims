# Deep-steel detector source-region diagnostic

## Question and result

The full-energy FW-CADIS pilot gives poor continuous-energy detector precision.
One proposed cause was removal of small detector source regions before adjoint transport.
The [controlled diagnostic](../../requirements/studies/S-02-DETECTOR-REGION-DIAGNOSTIC.md) rejects that explanation for this replay.
All five detector bins retain their target source regions across all 70 energy groups.
Each detector contains two target source regions, giving 700 region/group entries.
No entry fails the small-region threshold or forward-flux cutoff.

| Detector bin | Minimum mean hits per batch | Maximum mean hits per batch | Eligible region/groups |
| --- | ---: | ---: | ---: |
| 0 | 1.95 | 2.05 | 140/140 |
| 1 | 2.15 | 2.35 | 140/140 |
| 2 | 1.85 | 2.35 | 140/140 |
| 3 | 1.75 | 2.35 | 140/140 |
| 4 | 1.80 | 2.10 | 140/140 |

The small-region threshold is 1.5 mean hits per batch.
These counts do not establish adequate continuous-energy detector precision.
They establish that this removal mechanism does not remove the intended source in this pilot.

## Diagnostic corrections

The initial diagnostic ran after `adjoint_reset`, which clears hit counters but retains small-region flags.
In simple terms, the diagnostic observed the counts after their reset.
A second location records counts at the final forward batch.
This gives direct threshold evidence without changing transport state.

The first replay completed transport but failed MPI finalization on an unavailable network interface.
The follow-up uses `FI_PROVIDER=tcp`, as the retained baseline does.
The second replay exits zero but lacks forward rows.
Its diagnostic condition selected `FORWARD`; this pilot uses `FORWARD_FOR_ADJOINT`.
The third replay corrects only that diagnostic condition.
All earlier attempts remain in separate local output directories.

These changes correct observation locations and runtime communication settings.
Changing physics thresholds would not test the original mechanism.
No production source, transport setting, or app behavior changes.
The native source was restored after each diagnostic build.
The installed OpenMC executable was not replaced.

## Evidence and limits

The third replay exits zero after 23.154 seconds with one OpenMP thread.
All baseline XML files match byte-for-byte.
All weight-window datasets match numerically, including lower and upper bounds.
Both forward and adjoint tally result arrays match exactly, including stored sums and sums of squares.
The paired diagnostic contains 1400 rows.
Forward counts agree with the threshold flags; adjoint reset counters and retained flags agree with forward observations.

- [Audit result](../../../output/graduate-steel-region-diagnostic-r3-20261130/evidence-audit.json)
- [Audit script](../../../output/graduate-steel-region-diagnostic-r3-20261130/audit-evidence.py)
- [Diagnostic rows](../../../output/graduate-steel-region-diagnostic-r3-20261130/diagnostic-rows.csv)
- [Native patch](../../../output/graduate-steel-region-diagnostic-r3-20261130/instrumentation.patch)
- [Replay identities](../../../output/graduate-steel-region-diagnostic-r3-20261130/replay.json)

Large native binaries and HDF5 files remain local, with identities in the evidence records.
The audit requires these local files for reproduction.
The patch applies to native revision `a533fcd7f39f9f20bd769a37723c20c009bde079`.

Seven diagnostic regression tests pass, including stale schema, missing phase, duplicate keys, invalid values, and counter-reset controls.
`npm run typecheck`, `npm run typecheck:infrastructure`, `npm run build`, and `npm run check:site` pass.
The build retains its existing large-chunk warning.
Site checks do not establish browser behavior; no app code changed.

## Next discriminating test

The current all-energy flux target differs from energy-dependent foil reaction response.
That mismatch remains a hypothesis, not an established cause.
A follow-up must compare suitable response-weighted importance with unchanged continuous-energy source and detector definitions.
Keep the existing independent-seed and 10% precision criteria.
Do not treat an importance surrogate as physical benchmark validation.
S-02.05 and app admission remain open.
