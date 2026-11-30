# Finer multilevel spatial result

Date: 2026-11-30. Status: complete; all nine spatial cases remain unresolved.

## Verified result

The declared 64/128-cell campaign completed with exit code 1 for failed spatial criteria.
All 36 solves pass the unchanged population and energy checks.
All eighteen final-grid angular or frequency comparisons pass.
None of the nine cases passes every spatial criterion.
The seven prior passing cases retain their original 16/32-cell evidence.
The combined evidence therefore remains seven spatial passes among sixteen cases.

| tau | theta | q | Maximum mean change | Maximum local L1 change | Relative power change |
| --- | --- | --- | --- | --- | --- |
| 1000 | 1 | 0.001 | 0.0023522861 | 0.0037320273 | 0.0059756816 |
| 100000 | 1 | 0.001 | 0.00051445921 | 0.001072254 | 0.0265126 |
| 1 | 1 | 0.1 | 3.735161e-07 | 0.00013991374 | 6.7215402e-07 |
| 1000 | 1 | 0.1 | 1.3697753e-05 | 0.00040171076 | 0.00055856863 |
| 100000 | 1 | 0.1 | 6.7453414e-07 | 3.2165851e-05 | 0.0015212889 |
| 1000 | 5 | 0.001 | 0.00013806938 | 0.00022654985 | 0.019032892 |
| 100000 | 5 | 0.001 | 4.1087005e-06 | 1.1545581e-05 | 0.024290257 |
| 1000 | 5 | 0.1 | 4.9745951e-07 | 1.0126344e-05 | 0.002181251 |
| 100000 | 5 | 0.1 | 1.3430035e-08 | 2.548935e-07 | 0.004192016 |

Limits remain 1e-4 for each population metric and 1e-3 for relative power change.
For tau=1, theta=1, q=0.1, the power change passes but the local population change fails.
This case shows why power agreement alone cannot qualify the solution.

## Verification and retained artifacts

The [complete summary](fine-spatial-summary.json) retains all calls, failures, and source identities.
Verification checks all 109 raw manifest entries and recomputes each 64/128 spatial comparison from the saved CSV files.
The executable, seven source identities, baseline summary, and compatibility summary match their recorded hashes.
Exact source copies are archived beside the raw files after manifest verification.
Raw directory: `/Users/noahs/Developer/plasma-private-data/three-level-fine-spatial-20261130`.
The manifest describes original run artifacts; the later source copies have separate recorded source hashes.
Peak process RSS is 2,588,672 bytes. This is not a paired performance comparison.

## Interpretation and next step

Finer cells reduce several changes but do not meet the declared limits.
Passing balance and quadrature checks does not establish spatial resolution.
These comparisons do not establish an asymptotic order or a continuum error bound.
Do not relax the criteria or admit quantitative app radiation losses.

The [analytic field sensitivity component](TANGENT.md) addresses repeated exponential work during Jacobian construction.
The [coupled Jacobian protocol](JACOBIAN.md) declares its derivative, solution, and cost comparisons before implementation.
Qualify that candidate before a separately declared 256/512-cell refinement study.
Real atomic data, cylindrical geometry, discharge coupling, experimental comparison, and human review remain open.
