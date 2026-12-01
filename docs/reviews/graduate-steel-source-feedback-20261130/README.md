# Upstream source-feedback diagnosis

## Result

The [declared replay](../../requirements/studies/S-02-SOURCE-FEEDBACK.md) exits zero.
All 300 active cumulative detector tally arrays equal the retained candidate arrays exactly.
The independent audit passes all 28 point/batch source updates.
Each update includes all 70 incoming energy groups.
The four selected midpoints map to three distinct native source regions.
Points 2 and 3 map to region 10159; they are not independent regions.

At batch 385, each selected source matches the retained upstream ray observation exactly.
Only incoming group 0 contributes to outgoing group 0.
All other group contributions and direct external sources are zero.
The audit checks that the input library has no nonzero fission datasets.

## Source mechanism

For these observations, the equation reduces to:

`source = float32((sigma_s_00 / sigma_t_0) * old_flux_0)`.

The coefficient is about 0.5664.
The update reduces the previous group flux; it does not amplify that flux locally.
The complete audit reconstructs the sequential double-precision scattering sum,
its float32 storage, and the external-source addition.
Every reconstructed source equals the observed float32 value exactly.

| Native region | Old group-0 flux at batch 384 | Old group-0 flux at batch 385 | Updated source at batch 385 |
| --- | --- | --- | --- |
| 9519 | 1.98341e-8 | 1.09005e-3 | 6.17403e-4 |
| 9521 | 1.19891e-8 | 5.53628e-4 | 3.13573e-4 |
| 10159 | 3.24214e-9 | 9.62797e-5 | 5.45325e-5 |

The large old fluxes used at batch 385 arise from the preceding iteration.
Thus the source trace moves the unresolved event to the batch-384 upstream flux calculation.
It does not establish which batch-384 ray or source region initiated that event.
It does not establish transport convergence or a native solver defect.
The next trace should inspect source addition and ray contributions in these regions at batch 384.

## Evidence and checks

- [Launcher](../../../output/graduate-steel-source-feedback-20261130/run.py) and [campaign](../../../output/graduate-steel-source-feedback-20261130/campaign.json).
- [Selected midpoints](../../../output/graduate-steel-source-feedback-20261130/points.json).
- [Native patch](../../../output/graduate-steel-source-feedback-20261130/source-feedback.patch).
- [Independent audit](../../../output/graduate-steel-source-feedback-20261130/audit-evidence.py) and [result](../../../output/graduate-steel-source-feedback-20261130/evidence-audit.json).

The audit checks all reference and replay statepoint hashes, XML identities, and candidate-library identity.
It derives the midpoint coordinates again from the prior ray audit.
The native source is restored byte for byte after building.
The installed executable is unchanged.
Native binaries, raw logs, source copy, and HDF5 files remain local.
No app result or acceptance limit changes.

Four native-message decoder tests pass.
Both study scripts pass `python -m py_compile`.
`npm run typecheck`, `npm run typecheck:infrastructure`, `npm run build`, and `npm run check:site` pass.
The build retains its existing large-chunk warning.
The native patch retains blank context lines required by its recorded hash.
