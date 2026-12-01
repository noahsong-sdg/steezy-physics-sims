# S-01: Independent-run sampling follow-up

## Trigger and fixed plan

The eight-key local precision campaign failed its final inner-annulus energy precision checks at collision strength 1.
Six-standard-error ratios were 0.0626700 for axial energy and 0.0686223 for transverse energy.
The declared budget was 0.05.
All relative agreement and refinement screens passed.
Keep the original failed evidence unchanged.

Add keys 9 through 32 for the same final setting and collision strength 1.
Keep 491520 particles, 320 steps, 160 axial cells, 48 radial cells, and the isotropic conditional law.
Use the retained checked native input as the template.
The follow-up has 24 new runs and a fixed combined total of 32 runs.
Do not stop early when a check passes.
Retain memory and time measurements.

## Criteria

After all runs finish, calculate between-run standard errors from the combined 32 independent keys.
For every annular moment and sample time at collision strength 1, require six standard errors <= 5% of its positive mean.
Keep the original eight-key agreement and refinement evidence separate.
The larger sample does not overwrite that evidence or revise its criteria.
Use the existing parser, initial inventory, physical normalization, and native identity checks.
Reject missing, duplicate, stale, nonfinite, or altered-input records.

This is a fixed-size numerical precision follow-up selected after an observed sampling failure.
Do not report a formal confidence guarantee or a new independent experimental comparison.
Passing it does not qualify velocity-distribution shape, clone independence, or full-density resolution.
