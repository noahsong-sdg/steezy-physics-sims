# Forward response normalization and resolution

## Result and decision

Detector-specific response normalization is implemented and passes analytic checks.
The forward response estimates fail both declared resolution screens.
Do not use these estimates to launch a normalized-source CE comparison.
Keep the 10% limits and existing app gates unchanged.

| Configuration | Rays/batch | Total/inactive batches | Wall time | Peak resident memory |
| --- | ---: | ---: | ---: | ---: |
| Initial | 5000 | 20/10 | 11.171 s | 274.1 MB |
| Ray refinement | 10000 | 20/10 | 21.803 s | 277.3 MB |
| Iteration refinement | 10000 | 40/20 | 37.319 s | 274.6 MB |

All native runs exit zero with one OpenMP thread and seed 2601.
The maximum response change is 32.807% for ray refinement and 98.475% for iteration refinement.
Each limit is 10%, declared before execution.
The iteration comparison changes the inactive and active iteration counts together.
It does not isolate inactive-count sensitivity from active-count sensitivity.
Neither comparison establishes statistical independence, mesh convergence, or physical agreement.

## Problem and implementation

The previous surrogate gives each foil an equal group-sum normalization.
It does not account for the forward response in each detector.
Thus, weak and strong detector responses do not receive inverse-response weighting.
In simple terms, equal energy-shape weights do not give equal attention to weak detector responses.
This is a limitation of that surrogate, not a proven cause of its failed precision.

The new helper calculates each detector/foil response from the cell-integrated group flux and group-average cross section.
It sums each foil response function divided by its detector-specific response to form the adjoint coefficients.
The resulting source has four unit response contributions per detector before common scaling.
This construction preserves foil unit-scale invariance.
An analytic two-detector test checks the required inverse dependence on forward flux.

The helper remains separate from production and the previous source-shape calculation.
It changes no existing public behavior.
This makes the normalization directly testable without mixing it with native transport or app integration.
No normalized adjoint source has been admitted by this study.

## Evidence checks

The [protocol](../../requirements/studies/S-02-FORWARD-RESPONSE.md) records formulas, run settings, and limits.
The [campaign](../../../output/graduate-steel-forward-response-20261130/campaign.json) preserves all group fluxes, response denominators, source coefficients, and refinement differences.
The [audit](../../../output/graduate-steel-forward-response-20261130/evidence-audit.json) checks native completion, XML hashes, statepoints, and recomputed decisions.
Forward source XML, geometry, and materials match the retained importance model.
The new forward calculations remove weight-window generation and retain the source-region mesh.
Their tally resolves all five detector cells and 70 energy groups.

Independent compensated summation agrees with matrix-based response denominators within 2.643e-16 relative difference.
All detector source/flux contraction checks give four within the declared arithmetic tolerance.
Large statepoints and logs remain local, with hashes in the evidence record.
The audit requires these local files.

Four normalization regression tests pass.
They cover inverse detector scaling, foil unit invariance, malformed/stale arrays, and separate validity/refinement decisions.
Nine adjacent importance tests also pass.
`npm run typecheck`, `npm run typecheck:infrastructure`, `npm run build`, and `npm run check:site` pass.
The build retains its existing large-chunk warning.
No application code changes or new browser verification occur in this study.

## Remaining diagnosis

The arithmetic audit passes; the forward response resolution screen fails.
These observations do not establish why the forward estimates change.
Inspect forward source iteration, tally normalization, and inactive/active iteration sensitivity before increasing histories or interpreting the adjoint result.
Use a separately declared follow-up if a larger ray or iteration budget is needed.
Do not relax the existing criteria or promote a preparation estimate to physical benchmark validation.
S-02.05 remains open.
