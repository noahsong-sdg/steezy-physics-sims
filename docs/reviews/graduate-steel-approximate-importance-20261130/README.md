# Approximate response importance: retained negative result

**Date:** 30 November 2026.

**Decision:** Do not adopt this importance estimate. Keep app integration closed.

## Problem and cause

The forward response checks remain failed.
Those checks assess the forward estimate; they do not directly measure the value of its importance weights.
OpenMC states that rough adjoint estimates can suffice for window generation.
See [the primary method description](https://docs.openmc.org/en/stable/methods/variance_reduction.html).
This motivated a separate sampling experiment, not acceptance of the failed forward calculation.
The [original exploratory protocol](../../requirements/studies/S-02-APPROXIMATE-IMPORTANCE.md) was committed as `211a5d60` before launch.

The study pooled both retained forward seeds without selecting favorable iterations.
It used all 300 active iterations from each seed.
Each detector received q_cg = sum_f sigma_fg / R_cf.
The XML round trip preserved these coefficients with one common scale.
Separate unit normalization of each detector would remove the required relative detector strengths.
The new serializer retains these strengths explicitly.
It does not change existing importance helpers or app behavior.

## Native input correction

The adjoint pilot completed in 10.626 seconds, with peak RSS of 371,769,344 bytes.
It produced 188,874 positive window bins from 189,000 bins.
This coverage screen does not establish precision or physical accuracy.

The first CE launch rejected zero window cutoff before transport started.
The Python setter accepts zero, but the native XML reader requires a positive value.
In simple terms, the two input interfaces enforce different limits.
The failed inputs, log, and campaign remain retained.

The [format correction](../../requirements/studies/S-02-APPROXIMATE-IMPORTANCE-HDF5.md) uses the installed native HDF5 reader.
That reader accepts zero cutoff.
The copied window file changes only max_split, max_lower_bound_ratio, and weight_cutoff.
An independent audit checks every dataset and group attribute against the original file.
The mesh, energy bounds, window bounds, and other controls remain identical.
This correction preserves the declared cutoff without rebuilding the installed executable or changing the production default.
It is smaller than a native parser change and directly checks the inputs used for transport.

## Results

Both CE runs used 100,000 histories and one native thread.
All physical source terms and geometry/material/tally XML matched the retained CE benchmark.
The comparison below uses reported native transport time; it excludes importance preparation.

| Importance | Seed | Positive deep responses / 19 | Responses within 10% MCSE | Native time, s | Peak RSS, bytes |
| --- | --- | --- | --- | --- | --- |
| Retained all-energy | 2701 | 10 | 0 | 4.1273 | 332333056 |
| Retained all-energy | 2801 | 9 | 0 | 3.5123 | 335495168 |
| Approximate response | 2701 | 6 | 0 | 3.2891 | 337821696 |
| Approximate response | 2801 | 10 | 0 | 2.3778 | 333742080 |

No detector pair passed the combined precision screen: **0/19**.
All 19 pairs passed the five-combined-standard-error agreement check.
Large errors and shared zero scores make that agreement insufficient evidence.
The new estimate did not establish a useful precision gain.
Shorter transport time alone does not establish better sampling efficiency.
The new method also requires the pilot cost, plus retained forward-data preparation.
This study reuses those forward outputs; it does not measure their acquisition cost anew.

The result does not establish a native transport defect.
It does not establish physical benchmark agreement, source spatial convergence, or target qualification.
Keep the failed forward and CE precision gates separate.

## Evidence and checks

Retained metadata and launch scripts are in [the study directory](../../../output/graduate-steel-approximate-importance-20261130/).
Raw statepoints, native XML, and window HDF5 files remain local and outside Git.
Their recorded hashes support a local audit; metadata alone cannot regenerate missing raw files.

Checks completed:

- `python -m unittest test_steel_normalized_importance test_steel_forward_response test_steel_cadis_transport test_steel_precision`: 14 passed.
- `python output/graduate-steel-approximate-importance-20261130/audit-evidence.py`: passed.
- `npm run typecheck`: passed.
- `npm run typecheck:infrastructure`: passed.
- `npm run build`: passed, with the existing large JavaScript chunk warning.
- `npm run check:site`: passed.
- `git diff --check`: passed.

Python checks used `/Users/noahs/Developer/salamander-env/envs/moose/bin/python`.
The installed executable hash remains `7b28df8c85f6c5da68d3626dd75641955b72788ca90cdf031bc88768d16f9974`.
No app integration, native installation change, learner assessment, or human scientific approval occurred.

## Next decision

Do not promote this estimate or increase its run budget after inspecting these results.
The next study must test a specific sampling mechanism with declared budgets.
Candidate mechanisms include source-directed sampling and improved population controls near rare detector paths.
Source spatial convergence remains a separate requirement.
Continue the separator closure work without treating this negative target result as a project-wide blocker.
