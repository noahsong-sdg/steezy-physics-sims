# Fourfold ray-sampling comparison

## Question

Does a fourfold ray increase reduce the retained rare-path detector-response instability?
The flux-origin audit identifies a source-connected ray that dominates three upstream regions.
This result motivates a sampling test; it does not establish convergence.

## Controlled runs

Use the balanced candidate library and the installed native executable.
Run seeds 2601 and 2602 sequentially with one thread.
Increase rays per iteration from 5000 to 20000.
Keep 400 iterations, 100 inactive iterations, PRNG sampling, the naive estimator,
all geometry, physical sources, mesh, transport distances, and detector definitions unchanged.
Retain all 300 active cumulative statepoints for each seed.
Do not overwrite the retained 5000-ray runs.
Record wall time and peak resident memory as single observations, not controlled performance estimates.

## Screens

Preserve signed group increments and report every negative increment.
Retain the existing positive-response and nonnegative-increment screens.
Compare the last two 100-iteration response blocks against the existing 10% limit.
Compare final blocks between seeds against the same existing limit.
Report all 20 cell/foil comparisons separately.
Compare 20000-ray and 5000-ray final responses for each seed as a distinct sampling-refinement diagnostic.
Do not interpret agreement with an unconverged control as physical validation.

Describe largest-iteration response shares after the declared screens.
These shares are concentration diagnostics, not confidence measures or independent sample counts.
Do not change thresholds after observing results.
A passing screen alone does not qualify group, mesh, source representation, or benchmark agreement.
Keep app integration closed during this comparison.
