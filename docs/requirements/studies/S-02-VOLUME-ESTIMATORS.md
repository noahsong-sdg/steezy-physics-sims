# S-02: Controlled forward volume-estimator comparison

## Question

Determine whether the native per-iteration volume estimator removes the observed negative detector increments under the retained sampling budget.
The hybrid estimator uses simulation-averaged volumes for the affected detector regions.
The stage trace locates negative flux after signed transport differences are divided by that selected volume and added to the positive source.
This comparison tests an estimator mechanism; positivity alone does not establish accuracy or convergence.

## Controlled comparison

Use the retained 10000-ray, 80-batch, 10-inactive, seed-2601 forward model.
Use one thread, the installed native executable, and `FI_PROVIDER=tcp`.
Change only `random_ray.volume_estimator` to `naive`.
Write statepoints at every active batch, as in the retained hybrid normalization diagnostic.
Keep geometry, materials, source, group tally, mesh, nuclear data, ray distances, and sampling method unchanged.
Limit the native run to 120 seconds.
Use the retained hybrid run as the comparison; do not repeat it solely to regenerate existing data.

## Criteria and interpretation

Require native exit zero and cumulative realization counts 1 through 70.
Recover signed per-iteration increments without clipping or discarding negative values.
Record all negative locations and their magnitudes for each estimator.
Require finite nonnegative per-iteration detector flux for a positivity-screen pass.
Compare response blocks 41–60 and 61–80 against the unchanged 10% criterion.
Record responses, wall time, and memory for each estimator without claiming a timing distribution.
Check cumulative reconstruction and unchanged physical XML/source identity.
Keep positivity, iteration resolution, independent-seed precision, and physical validation separate.
Do not replace the default estimator or launch normalized-source CE work unless the relevant existing gates pass.
A positive but unconverged solve remains unsuitable for response normalization.
