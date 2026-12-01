# Strict target refinement and prompt heat comparison

**Date:** 30 November 2026, Pacific time.\
**Result:** All 18 cases pass the unchanged 0.05 K final comparison; all 36 levels pass the energy check.\
**Acceptance:** No physical operating limit or app solver admission.

## Problem and execution path

The joint target study admitted 18 input cases and excluded eight cases outside the coolant correlation domain.
It used an exploratory 2 K refinement criterion.
The final temperature criterion is 0.05 K.
In simple terms, the earlier screen had not demonstrated the resolution required for the final study.
It was not evidence of a failed energy ledger or a validated operating limit.

The new [protocol](../../requirements/studies/S-02-STRICT-JOINT.md) retains every admitted input and exclusion.
It uses the same delivered charged-particle source and consistent interface repartition.
Film and backing depth grids remain fixed at the retained fine source grid.
Each case compares (radial cells, coolant cells, maximum time step) of (128,64,0.000390625 s) and (256,128,0.0001953125 s).
The metric is the maximum difference across the full retained peak-temperature history.
It is not only the difference between the two overall maxima or final temperatures.
Every level must also pass the existing energy-residual criterion.
This joint refinement does not independently separate space, coolant, and time errors.
Earlier separate depth and source controls remain separate evidence.
Two levels do not establish an asymptotic convergence order or a proved continuum-error bound.

The smallest coherent fix is to run the missing final comparison with unchanged limits.
Changing the criterion or promoting the exploratory pass would not supply that evidence.
The native Rust assembly and vector operations remain unchanged; SciPy calls the native sparse linear solver.

## Preserved scheduling continuation

The original sequential run completed four levels for the first two copper cases.
Its receipt and completed files remain unchanged in output/graduate-strict-joint-20261130.
A separate checkpoint records the process stop and exact receipt hash.
The [continuation protocol](../../requirements/studies/S-02-STRICT-JOINT-CONTINUATION.md) changes scheduling only.
Four independent case processes use one BLAS/OpenMP thread each.
The new receipt retains original source identities and records the continuation code and checkpoint identities.
The independent audit checks all 36 final level files, exact input-case accounting, backend identities, and all eight exclusions.
It also rejects a level file outside the checkpoint receipt.
A separate regression test covers that stale or unrecorded-file case.

The old receipt retains its historical RUNNING status because it is preserved without changes.
Its checkpoint records that the process stopped.
Use the continuation receipt for final status.

## Prompt heat without a mesh transfer assumption

The earlier sharp prompt increment was solved on its declared thermal meshes.
It cannot automatically be added to a new finer primary result as if the operators were identical.
The [maximum-principle protocol](../../requirements/studies/S-02-PROMPT-MAXIMUM-BOUND.md) supplies a separate conservative comparison.
This answers a ranking question without requiring another complete thermal-response campaign.

Write the added-temperature equation as C du/dt + L u = q s(t), with u(0)=0.
C is a positive diagonal heat-capacity matrix.
The passive conductance and upwind coolant operator has nonpositive off-diagonal entries and L 1 >= 0.
Set alpha=max_i(q_i/C_i) and B(t)=alpha integral_0^t s(v) dv.
For the uniform vector B 1, the residual C alpha s + L 1 B - q s is nonnegative.
The comparison principle therefore gives 0 <= u_i(t) <= B(t).
Backward Euler preserves this comparison because C/dt+L is a strictly diagonally dominant M-matrix with nonnegative inverse.
Conservative volume averaging within a material cannot increase max(q/C).
The retained grids place cell boundaries at the film/backing interface.

The comparison uses the same declared prompt field, including the secondary-power overcount and five-standard-error additions.
It gives maximum added-temperature bounds of 13.91050 K for copper and 14.44258 K for steel.
Both strict-grid remapping checks pass.
An independent two-cell implicit solve stays below the comparison function during irradiation and shutdown.
These bounds are much looser than the earlier computed increments below 0.002 K.
A loose applicable bound can still answer a ranking question.
It does not replace the earlier sharper response evidence.

This is a deterministic bound on the declared field and passive linear model.
Five standard errors do not establish a proved physical confidence bound, especially for unsampled paths.
The bound excludes delayed activation, source feedback, temperature-dependent coefficients, boiling, and material failure.
During beam-off time it remains constant and supplies no cooling-rate prediction.

## Material consistency check

The source exporter maps materialColumnM2/filmThicknessM to formulaDensityPerM3.
For both current sources this is 1e27 formula units/m3.
With [NIST Li7](https://physics.nist.gov/cgi-bin/Compositions/stand_alone.pl?ele=Li), [tritium](https://physics.nist.gov/cgi-bin/Compositions/stand_alone.pl?ele=H), and [CODATA mass](https://www.physics.nist.gov/cuu/pdf/wall_2022.pdf) values, a pure uniform Li7-T film has implied density 16.6586 kg/m3.
The separately declared 2e6 J/(m3 K) capacity then implies 120,058 J/(kg K).
The classical harmonic comparison C_v=6 n_formula k_B is 82,838.94 J/(m3 K), about 24.14 times smaller than the declared capacity.
The [NIST thermometry reference](https://nvlpubs.nist.gov/nistpubs/Legacy/IR/nbsir85-3133.pdf#page=76) describes the corresponding 3R per mole of atoms.
This is a consistency diagnostic, not a measured LiT property or universal capacity bound.
The reproducible arithmetic and input identities are retained in target-scales.json.
The earlier ad hoc dimensional-check.json and film-consistency.json remain as development records.

The numerical study keeps these inputs unchanged.
Its pass cannot establish that they describe one physical film.
If an omitted host supplies thermal capacity, it must also enter a consistent material, stopping, and transport description.
This joint material-definition check has higher physical priority than further reduction of an already small numerical difference.
Do not silently replace capacity with the harmonic comparison.

The target-scales.json record also gives through-depth times of 0.008625 s for copper and 0.2667 s for steel.
Across the 20.1076 mm footprint, the characteristic times are 3.487 s and 107.82 s.
At 10 s, the radial Fourier numbers are 2.868 and 0.09275.
At contact resistance 1e-4 m2 K/W, contact/backing resistance ratios are 40 and 1.5.
These conditional scales explain why radial spreading and physical contact need separate assessment.

## Final result

The [independent audit](../../../output/graduate-strict-joint-continuation-20261130/audit.json) verifies all 18 cases and all 36 levels.
All eight original coolant-domain exclusions remain unchanged.
The worst full-history difference is 0.02985125 K, below 0.05 K.
All energy residuals pass the original criterion.
The audit independently reconstructs the prompt bound and the pointwise combined peak brackets.

| Result | Copper | Stainless steel 316 |
| --- | ---: | ---: |
| Fine primary peak range, K | 393.3165–429.3494 | 462.8978–523.3760 |
| Maximum final history difference, K | 0.0207594 | 0.0298512 |
| Conservative prompt increment bound, K | 13.91050 | 14.44258 |
| Prompt range with numerical comparison margins, K | 393.2990–443.2803 | 462.8747–537.8485 |

The ranges remain separate by at least 19.59 K under the declared model and inputs.
The final row adds each case's numerical difference as a resolution margin.
It is not a proved continuum-error interval or a measured physical uncertainty interval.
This conditional separation does not select a physical backing or establish survival.
The material consistency and missing physical-input limits above remain relevant.

Maximum sampled aggregate RSS for the parent and its direct children is 1,204,544 KiB, about 1.149 GiB.
The monitor samples once per second during the monitored portion of the continuation.
This is not a strict bound on peak memory.
All campaign workers finish and exit.

## Reproduction and checks

Use the existing isolated MOOSE Python environment.
Run each campaign in a fresh output folder.
Retain the declared protocols and source identities.
Use OMP_NUM_THREADS=1 and OPENBLAS_NUM_THREADS=1 for each worker.

Run scientific/reactor-engineering/audit_strict_joint.py with the continuation folder and prompt-bound.json as arguments.
The independent audit reconstructs the prompt source-rate bound and full-history backing comparison.
It checks the source identities before combining evidence.
The numerical expansion uses each case's last refinement difference as a resolution indicator, not a statistical confidence interval or a proved error bound.

Run these checks from the repository, with the isolated scientific environment active:

```sh
python -m unittest discover -s scientific/reactor-engineering -p test_strict_joint.py
python -m unittest discover -s scientific/reactor-engineering -p test_prompt_maximum_bound.py
python -m unittest discover -s scientific/reactor-engineering -p test_target_scales.py
python scientific/reactor-engineering/audit_strict_joint.py output/graduate-strict-joint-continuation-20261130 output/graduate-strict-joint-continuation-20261130/prompt-bound.json
```

The strict, maximum-bound, scale, joint-interface, and joint-nuclear tests pass: 14 tests.
The activation data tests pass: three tests.
The course tests pass: seven tests, including saved-answer compatibility and the historical-status regression.
The fresh parent nuclear audit verifies all 18 earlier response cases, 36 response levels, and eight exclusions without changing their files.
The final learning-flow checks pass on desktop and phone: eight browser cases.
These cover rendered rate math, closed prediction answers, visible limits, saved progress, old links, the app reader, and page-width fit.
The standard typecheck, infrastructure typecheck, production build, source lint, and built-site check pass.
Exact commands and retained artifact identities are in verification.json beside this report.

The first new browser test incorrectly required an unpublished GitHub source-revision URL to return HTTP 200.
The existing build intentionally pins report links to the producing revision.
The revised test checks that revision link; local report provenance is checked separately.
All eight final browser cases pass. Remote report publication is not claimed.
The first draft also used raw LaTeX delimiters that this compiler does not render.
The fix uses the existing math-static fence, with a browser regression check for rendered KaTeX.
This avoids a second math parser or an unsupported fallback.

## Review of changed paths

The Rust matrix path adds paired positive diagonal and negative off-diagonal conductances.
Its upwind coolant path adds a nonnegative inlet row sum.
These operations support the passive comparison used above.
The bound does not introduce a new coupled thermal solver.
The final audit retains numerical failures as failures and rejects missing, duplicate, stale, or unrecorded data.
No new network write, application data migration, or physical solver admission enters the changed path.
The course keeps its scored questions and saved-state edition; existing saved-answer tests pass.
The changes preserve previous scientific receipts and add new result folders.
They do not close the requirements below.

## Remaining physical and graduate requirements

The [activation audit](../graduate-activation-data-20261130/README.md) retains original production-data conflicts and source-transfer limits.
Current source-matched inventories and complete delayed-energy deposition remain open for both backings.
Applicable film properties, beam delivery, physical contact, coolant conditions, and support load paths still control physical operating claims.
Finite-range charged-particle stopping and sub-bin nuclear localization remain separate physical requirements.
The separator still lacks a closed discharge and experimentally supported complete operating point.
The restricted stationary study rejects combined assumptions; it does not establish a successful device.
Actual learner assessment and named independent human review remain open.
Numerical checks cannot supply those requirements.
