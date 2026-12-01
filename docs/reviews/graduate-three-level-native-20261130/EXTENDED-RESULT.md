# Completed 1024/2048-cell study

The campaign completed on 30 November 2026 and returned status 1.
Three of five cases pass the unchanged spatial and final-grid quadrature criteria.
Two cases remain unresolved.
The [protocol](EXTENDED-SPATIAL.md) and [summary](extended-spatial-summary.json) retain the complete scope and decisions.

## Results

| Depth | Inverse temperature | Collision scale | Maximum local population L1 change | Relative escaped-power change | Decision |
| --- | --- | --- | --- | --- | --- |
| 1000 | 1 | 0.001 | 0.00014395842 | 8.4434001e-05 | spatial failure |
| 100000 | 1 | 0.001 | 5.6281112e-05 | 0.00059302377 | pass |
| 1000 | 1 | 0.1 | 2.5123328e-05 | 2.4529275e-06 | pass |
| 1000 | 5 | 0.001 | not available | not available | linear solve failure |
| 100000 | 5 | 0.001 | 6.726038e-07 | 0.00068300768 | pass |

The local population limit is 1e-4; the relative escaped-power limit is 1e-3.
Each volume-mean population change must also remain at or below 1e-4.
All four completed paths pass both final-grid quadrature checks.
Seventeen of eighteen attempted solves pass balance checks.
The fourth path stops after its failed 2048-cell solve, as the protocol requires.
Its two dependent quadrature calls do not run.

## Unresolved results

At depth 1000, inverse temperature 1, and collision scale 0.001, the local population change remains above its limit.
The separate [local-error assessment](LOCAL-ERROR-RESULT.md) describes the observed refinement components.
It does not change the acceptance criterion or establish an asymptotic error bound.

At depth 1000, inverse temperature 5, and collision scale 0.001, GMRES reaches its 256-iteration limit.
The recomputed relative linear residual is 6.718762874472657e-10, above the required 1e-10.
The solver rejects the step and returns status 1.
This identifies the failed numerical condition, not the cause of slow convergence.
A separate diagnostic must distinguish restart effects, conditioning, and numerical limits before selecting a change.
Do not relax the residual limit or initialize further solves from the failed state.

## Verification and limits

The independent verifier checks all eighteen exact inputs, raw identities, conservative inventories, and all five decisions.
It recomputes spatial and quadrature comparisons from retained outputs.
It also verifies all 244 prerequisite replay comparisons and all 56 paired measurements.
Source, helper, executable, prerequisite, and raw-manifest identities pass verification.
The maximum recorded process RSS is 5,439,488 bytes, including the failed solve.
The scientific calls run sequentially; these timings are not an isolated performance benchmark.

The original raw manifest remains unchanged.
Extra helper copies and the console log have a separate archive manifest.
Seven original passes, four 256/512 passes, and three new passes give fourteen bounded passes across different mesh ranges.
Two of the original sixteen cases remain unresolved.
These synthetic results do not establish real lithium applicability, device validation, or quantitative app radiation-loss admission.
