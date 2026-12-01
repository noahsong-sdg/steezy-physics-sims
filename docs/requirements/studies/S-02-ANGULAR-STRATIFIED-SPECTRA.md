# S-02: Weighted angular sampling

The analogue eight-run campaign fails the declared local precision limits.
Its geometry-integral checks pass. Keep its histories and failures unchanged.

Before the follow-up, divide direction cosine mu into twelve intervals.
Use boundaries -1, -0.1, -0.01, -0.001, -0.0001, -0.00001, 0 and their positive counterparts.
For an isotropic source, the physical interval probability is its width divided by two.
For every original depth/energy source, create one source per angular interval.
Multiply its physical strength by that interval probability.
Keep the original position, energy, and particle distributions.
Use uniform source selection with OpenMC's source-strength weight correction.

For source index i, physical probability is pi and sampling probability is qi=1/N.
The particle weight is wi=pi/qi. Then sum(qi wi)=1.
The weighted source remains isotropic in expectation, including its original depth/energy probabilities.
Check the zeroth, first, and second direction-cosine moments analytically.
Verify every physical interval strength against the original source strength.
Record the original and new source descriptions and the exact solver weighting source identity.

Repeat both backings, both depth/energy levels, and both independent seeds.
Keep the previous particle counts, tally definitions, region volumes, and all precision/compatibility thresholds.
Compare mapped results with the retained analogue campaign using five summed standard errors plus 5%.
This is a variance-reduction control, not a new physical source or measured validation.
Keep failed sampling, empty groups, inventory completeness, and decay deposition limits visible.
