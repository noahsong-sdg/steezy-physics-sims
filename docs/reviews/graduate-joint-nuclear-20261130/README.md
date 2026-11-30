# Prompt nuclear heating across joint thermal inputs

## Problem and cause

The preceding nuclear screen used the baseline target thermal operator.
The joint study then changed contact resistance, backing conductivity, and coolant flow.
Those coefficients determine the temperature response, so the old increment cannot bound the changed cases without another calculation.
In simple terms, the same added heat can cause different warming when the heat-removal path changes.

## Correction and choice

The new study reuses the audited neutron/photon response and recomputes the thermal increment for every admitted joint case.
It retains each case's actual contact, conductivity, coolant flow, depth grid, and two numerical levels.
The runner removes primary heat and starts at inlet temperature to solve the added response alone.
Linear superposition then gives a conditional combined-temperature bracket at each retained source time.
This avoids repeating unchanged cold neutron transport or changing the public app solver.
It also avoids assuming that one baseline thermal response represents all operating sensitivities.

The [prospective protocol](../../requirements/studies/S-02-JOINT-NUCLEAR.md) declares all inputs and numerical checks.
The parent [decision study](../graduate-decision-closure-20261130/README.md) retains consistent interface forcing and coolant-domain exclusions.
The parent [nuclear study](../graduate-study-losses-20261130/README.md) retains raw transport identities and unresolved film sampling.

## Source, accounts, and uncertainty

The source uses the same delivered beam, isotropic mean-energy bins, cold data, and local electron deposition as the parent transport study.
The screen adds neutron mean plus five standard errors in each source bin.
It also places the whole target secondary mean plus five conservative standard errors into every source bin.
This deliberate overcount is not a physical deposited-energy ledger or a certified confidence interval.
The source remains piecewise uniform within its bins; the result does not bound arbitrary sub-bin concentration.

Every new thermal level maps the field conservatively to its own grid.
The independent audit reconstructs total overcounted power and its time integral from the retained source history.
It checks both energy residuals and full-history refinement changes.
At each retained time, positivity brackets the combined peak between the primary peak and primary peak plus largest added response.
The upper bracket need not equal the actual combined peak because the spatial maxima can differ.
The final envelope includes observed primary and nuclear numerical changes; these are indicators, not rigorous error bounds.

The source rate must remain within 1e-6 of the frozen response during active exposure.
Rate agreement alone does not establish an unchanged neutron energy/angle spectrum.
The runner and auditor check parent source, code, and raw transport identities.
The eight transitional-flow cases retain their original exclusions and receive no combined-temperature prediction.

## Remaining limits

This calculation connects two existing studies; it does not establish an operating allowable.
Source direction, cold-data applicability, film sampling, finite-range backing stopping, and temperature/composition feedback remain open.
Activation completeness, boiling margin, support loads, material damage, and service life also remain open.
The separator's charge/power contradiction remains a separate priority.
The project still needs applicable independent measurements, actual learner submissions, and named human review.

## Reproduction

Use the repository root and the isolated MOOSE Python environment.
Set OMP_NUM_THREADS and OPENBLAS_NUM_THREADS to 1.
Preserve an existing campaign before another run; the runner rejects an existing summary.

```sh
python scientific/reactor-engineering/joint_nuclear.py
python scientific/reactor-engineering/audit_joint_nuclear.py
python -m unittest discover -s scientific/reactor-engineering -p 'test_joint_nuclear*.py'
```

## Completed result

All 18 admitted cases complete at both retained levels: 36 additional thermal solves.
All added-source energy audits and 0.005 K full-history increment criteria pass.
The source drift remains about 2.403e-7, within the declared 1e-6 allowance.
All eight original transitional-flow cases remain excluded.

| Backing | Largest added response, K | Largest final history change, K | Conditional envelope expanded by observed numerical changes, K |
| --- | ---: | ---: | ---: |
| Copper | 0.001257689 | 1.65e-06 | 393.093305–429.534359 |
| Stainless steel 316 | 0.001890990 | 9.51e-07 | 462.781632–523.598625 |

The expanded envelopes remain separate across these assumed input combinations.
Prompt nuclear heat does not change the backing-temperature conclusion under the stated source and thermal assumptions.
The new maxima exceed the baseline increments; copying the baseline value would have missed those responses.
This result does not extend the conclusion beyond the declared cold-source and spatial-deposition assumptions.

The [independent audit](../../../output/graduate-joint-nuclear-20261130/audit.json) checks identities, source energy, full-history changes, and pointwise brackets.
The [complete result](../../../output/graduate-joint-nuclear-20261130/joint-nuclear.json) retains every increment history and excluded case.
The source manifest records its listed files; it is not a complete executable-environment lock.

## Verification completed

- Independent audit: all 18 cases, 36 levels, eight exclusions, source identities, energy accounts, and pointwise brackets pass.
- Engineering Python suite: 146 tests pass, including six new envelope, stale-input, energy, bracket, and admission checks.
- Tutorial, equation, and reader tests: 28 pass.
- Desktop and phone study-flow tests: both pass, including the new answer panel.
- `npm run typecheck` and `npm run typecheck:infrastructure` pass.
- `npm run build` and `npm run check:site` pass; the existing chunk-size warning remains.
- Both Git whitespace checks pass.

The change adds a study and lesson; public numerical behavior and persisted user data remain unchanged.
No new external service, credential, or migration is introduced.
Automated checks do not establish independent physical validation, learner performance, or named human review.
