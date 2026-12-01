# Prompt nuclear response with changed film capacity

Date: 30 November 2026, Pacific time.

## Problem, cause, and fix

The previous film-capacity study used a no-conduction bound for added prompt nuclear heat.
Its local heating rate divides the source power by cell heat capacity.
Lower capacity increased the bound to hundreds of kelvin, even though primary peaks barely changed.
In simple terms, that comparison did not let heat leave the hottest source cell.
The large bound did not demonstrate large actual heating or a reversed material ranking.

The new calculation solves the added response with the same thermal operator as each primary case.
It reuses the retained Rust thermal operations, sparse solve, source envelope, and conservative spatial remap.
It changes neither a retained solver nor a previous result.
This is the smallest calculation that tests whether the loose bound changes the backing comparison.
A new coupled transport solver would not resolve the known looseness more directly.

The [prospective protocol](../../requirements/studies/S-02-CAPACITY-NUCLEAR-RESPONSE.md) sets both joint levels and all acceptance limits before execution.
Each backing uses film capacities of 50000 and 100000 J/(m³ K).
The added calculation starts at inlet temperature and removes primary charged-particle heating.
The retained neutron source follows the original beam-on history.
The two spatial/time levels match the primary calculations exactly.

## Results

All eight solves finish. All four full-history comparisons pass the unchanged 0.005 K response criterion.
The largest response-history difference is 2.064e-7 K.
All eight levels pass the 1e-8 scaled energy-residual and source-integral checks.
The separate auditor reconstructs the temperature brackets and resolution verdicts from the retained histories.

| Backing | Film capacity, J/(m³ K) | Added maximum, K | Combined peak bracket, K |
| --- | ---: | ---: | --- |
| Copper | 50000 | 0.000761821 | 398.210898–398.211660 |
| Copper | 100000 | 0.000761821 | 398.210898–398.211660 |
| Stainless steel 316 | 50000 | 0.001245402 | 471.644058–471.645304 |
| Stainless steel 316 | 100000 | 0.001245402 | 471.644058–471.645304 |

The conditional brackets remain separate across both tested capacities.
This removes the earlier loose-bound obstruction for these baseline scenarios.
Observed numerical changes are resolution diagnostics, not rigorous continuum-error bounds.
The preceding primary history differences remain 0.02715 K for copper and 0.04045 K for steel.
Do not interpret the table's printed digits as physical temperature accuracy.

The [campaign](../../../output/graduate-capacity-nuclear-response-20261130/campaign.json) retains source identities and both levels for every case.
The [audit](../../../output/graduate-capacity-nuclear-response-20261130/audit.json) retains level-file identities and independent comparison results.
The earlier no-conduction bounds and failed coarse primary levels remain unchanged.

## Interpretation and unresolved limits

For this fixed linear thermal model, superposition and positivity bound the combined maximum.
Its lower endpoint is the primary maximum. Its upper endpoint adds the largest added response at each source time.
The upper endpoint need not equal the exact combined peak because the maxima can occur at different locations.
This comparison applies to the tested capacity hypotheses and retained baseline conditions.
It is not a universal material ranking or an operating permit.

The envelope adds five reported standard errors and assigns the entire secondary budget to every spatial bin.
That allocation overcounts physical power. It is a localization sensitivity envelope, not a physical energy account.
Five standard errors do not prove simultaneous statistical coverage or bound unsampled physical source components.
The capacity hypotheses remain sensitivity inputs, not measured LiT properties or a probability interval.
Delayed activation, phase change, structural life, tritium retention, and detailed coolant geometry remain unresolved.
Physical qualification and app admission remain false.

The earlier activation spectra also cannot directly establish this target's shutdown heat.
Their source and geometry differ, as recorded in the [activation applicability audit](../graduate-activation-data-20261130/README.md).
The next activation calculation must sample the current target geometry and source for both backings.
It must use actual region volumes, retain empty-group limits, and check energy and spatial resolution.
The old spectrum utility uses the beam radius as the target radius; the current assembly target is larger.
Reusing that utility unchanged would normalize an incomplete tally region as if it covered the target.
Complete reachable reaction paths and delayed-energy deposition remain necessary after spectra are available.

Tutorial 7 derives the response equation and the maximum-temperature bracket.
Its prediction question requires the learner to distinguish numerical agreement from physical validation.
No actual learner result or independent human assessment is supplied by this calculation.

## Reproduction

Use the existing native scientific environment. No Docker service is required.
Run the response script with a new output directory; it refuses to replace a retained campaign.
Set OPENBLAS_NUM_THREADS=1 and OMP_NUM_THREADS=1 before the run.

```sh
/Users/noahs/Developer/salamander-env/envs/moose/bin/python scientific/reactor-engineering/capacity_nuclear_response.py output/capacity-response-new-run
/Users/noahs/Developer/salamander-env/envs/moose/bin/python scientific/reactor-engineering/audit_capacity_nuclear_response.py output/capacity-response-new-run
```

The first command starts four independent single-thread workers.
Each worker runs the two thermal levels for one backing/capacity case.
The auditor verifies retained identities, matching primary settings, energy checks, brackets, and refinement verdicts.
It does not independently validate the physical model or rerun neutron transport.

## Final checks

- Scientific tests: `PYTHONPATH=scientific/reactor-engineering /Users/noahs/Developer/salamander-env/envs/moose/bin/python -m unittest test_capacity_nuclear_response test_film_capacity_study -v` — 9 pass.
- Course tests: `node_modules/.bin/tsx --test tests/marathon-course.test.ts` — 7 pass.
- Browser checks: `node_modules/.bin/playwright test e2e/completion-learning.spec.ts --workers=1` — 6 pass on desktop and phone.
- `npm run typecheck`, `npm run typecheck:infrastructure`, and `npm run lint` — pass.
- `npm run build` and `npm run check:site` — pass. The existing large-chunk warning remains.
- Retained audit reproduction and all recorded source/level identities — pass.
- `git diff --check` — pass.

The largest recorded energy residual is 1.305e-11 J.
The built tutorial links to implementation revision f9052dd1, which contains the report and retained results.
The subsequent verification commit preserves this check record without changing the calculation or lesson.
No deployment or remote push is performed.
