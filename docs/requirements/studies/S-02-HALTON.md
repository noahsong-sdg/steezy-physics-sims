# S-02: Controlled randomized Halton ray sampling

## Question and execution path

Does randomized Halton ray sampling reduce the unresolved detector response drift at the retained run budget?
The native `RandomRay::initialize_ray` dispatches ray sampling through `sample_method`.
`sample_halton` uses a randomized five-dimensional sequence for box position and isotropic direction.
The retained model uses a uniform box and isotropic ray source, as this path requires.
The physical neutron source is separate from this numerical integration source.

The [OpenMC sampling guide](https://docs.openmc.org/en/stable/usersguide/random_ray.html#quasi-monte-carlo-sampling) describes this variance-reduction option.
Improvement for this model is a hypothesis, not an established result.
A passing global source-region miss rate does not guarantee stable rare detector responses.

## Controlled comparison

Change only `sample_method` from the default PRNG to `halton`.
Use the retained longer forward study as the control.
Keep 5000 rays per batch, 400 batches, 100 inactive batches, seeds 2601 and 2602, and estimator `naive`.
Keep geometry, materials, groups, physical source, meshes, tallies, and transport distances unchanged.
Use the same installed executable, one thread, and sequential seeds.
Limit each native run to 360 seconds.
Retain failed results without changing criteria.
Write each active statepoint from batch 101 through 400.

## Analysis and decision

Preserve signed increments without clipping and report negative detector/group increments separately.
Require no negative increments for the positivity screen.
Compare response blocks 201–300 and 301–400 for all twenty detector/foil targets against the retained 10% limit.
Compare final blocks between seeds against the same limit, with seed 2602 as denominator.
The first active block remains diagnostic.
These screens do not establish independent samples or confidence intervals.
Compare elapsed time, memory, miss rate, block drift, and seed differences with the retained PRNG study.
Do not infer a general variance reduction from two seeds.

Verify native completion, input hashes, group ordering, cumulative reconstruction, and recomputed acceptance decisions.
Verify the settings difference explicitly and preserve the original PRNG results.
If any screen fails, keep normalized-source CE work and app integration closed.
Passing this comparison alone cannot close ray-count, mesh, group, adjoint, or physical benchmark requirements.
