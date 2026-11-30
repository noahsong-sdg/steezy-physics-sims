# Large fast-response score: native stage diagnosis

## Scope and result

Replay candidate seed 2601 under the [declared protocol](../../requirements/studies/S-02-POSITIVE-STAGES.md).
Keep all XML and physical inputs unchanged.
Observe cell 308, native group 0, batches 382–388.
The legacy NEG_ADD and NEG_FINAL record names describe stages, not signs.

The native replay exits zero.
All 300 active cumulative detector tally arrays equal the retained candidate arrays exactly.
The independent audit passes source-addition, stabilization, and final-score arithmetic.
This is a diagnostic result. Transport acceptance and app integration remain closed.

## Location of the spike

At batch 385, the two target source regions give:

| Quantity | Region 10150 | Region 10151 |
| --- | --- | --- |
| Flat source | 2.02178e-9 | 5.07529e-10 |
| Transport correction | 6.49135e-5 | 4.33662e-5 |
| Final scalar flux | 6.49156e-5 | 4.33667e-5 |
| Final region score | 2.51733e-6 | 1.63549e-6 |
| Mean volume / iteration volume | 1.04813 | 0.44908 |

The transport correction is delta divided by total cross section and iteration volume.
The flat source is then added.
No stabilization applies to these observations.
The final score uses the mean physical volume and source normalization.

The large correction already exists before source addition.
Neither observed volume ratio is an extreme small-volume multiplier at this batch.
Normalization changes from 0.152679 at batch 384 to 0.152772 at batch 385.
Thus the trace locates the spike in the incoming transport contribution, rather than a large local flat source or normalization jump.
It does not identify the responsible ray or exclude upstream source fluctuations.

At batch 386, flat sources rise to 3.51856e-5 and 2.35056e-5.
Negative transport corrections reduce the final fluxes to about 1e-5.
This establishes propagation into the following source iteration.
It does not establish that the entire response discrepancy has one cause.
The next diagnosis should observe contributing ray segments and incoming angular flux at batch 385.
Do not change the estimator or increase inactive batches as a substitute for that diagnosis.

## Recovery and evidence limits

The first build fails because the MPI compiler wrapper cannot find the environment compiler.
Adding the scientific environment bin directory to PATH permits the diagnostic build.
Both build logs remain local. The installed executable is unchanged.
The native source is restored byte for byte after each build attempt.

The launcher finishes the native run and exact array comparisons, then fails its stage audit.
Its campaign status remains `analyzing`; it is not a completed analysis record.
The later independent audit is the authoritative completed analysis.
No native rerun is used to recover the analysis.

At batch 382, direct region scores sum to 9.404633294258269e-11.
Subtracting cumulative totals gives 9.40463329424023e-11.
Their relative difference is about 1.92e-12, above the original direct-score tolerance.
The discrepancy is at the rounding scale of the accumulated totals.
The recovered audit bounds only this subtraction comparison by two ULPs of each total.
It retains the existing strict checks for native source and score formulas.
This rounding bound is not a physical acceptance threshold.

## Verification

- [Launcher](../../../output/graduate-steel-positive-stages-20261130/run.py) and [campaign](../../../output/graduate-steel-positive-stages-20261130/campaign.json).
- [Read-only native patch](../../../output/graduate-steel-positive-stages-20261130/instrumentation.patch).
- [Independent audit](../../../output/graduate-steel-positive-stages-20261130/audit-evidence.py) and [result](../../../output/graduate-steel-positive-stages-20261130/evidence-audit.json).

The audit verifies XML identities, candidate-library identity, all reference statepoint hashes,
exact cumulative arrays, native stage formulas, and cumulative-subtraction rounding.
It records replay statepoint hashes and all selected observations.
Raw native binaries, source copy, HDF5 files, and logs remain local.
The launcher records binary, library, XML, and patch hashes.

Four native-message tests and three stage-arithmetic tests pass.
Both study scripts pass `python -m py_compile`.
`npm run typecheck`, `npm run typecheck:infrastructure`, `npm run build`, and `npm run check:site` pass.
The build retains its existing large-chunk warning.
`git diff --check` passes.
