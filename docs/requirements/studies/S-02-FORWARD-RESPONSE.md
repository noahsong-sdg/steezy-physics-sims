# S-02: Forward response normalization and resolution

## Purpose

Construct detector-specific adjoint source coefficients from energy-resolved forward flux and the retained foil responses.
Use the retained multigroup source, geometry, materials, mesh, and CASMO-70 groups.
This remains a multigroup importance surrogate, not physical benchmark validation.

For detector c and foil f, define R_cf = sum_g sigma_fg Phi_cg.
Phi_cg is the cell-integrated group flux tally.
Use q_cg = sum_f sigma_fg / R_cf.
This gives sum_g q_cg Phi_cg = 4 for each detector before common source scaling.
A common scale cancels from the relative source specification.
Do not replace detector-specific R_cf with a group sum of cross sections.

## Declared forward checks

Run three forward-only configurations with one thread and seed 2601:
5000 rays with 20 batches and 10 inactive batches;
10000 rays with 20 batches and 10 inactive batches;
10000 rays with 40 batches and 20 inactive batches.
Use the installed executable and existing multigroup library.
Record group flux arrays and source identities for every configuration.
Require exit zero, finite nonnegative group means, and strictly positive response denominators.
Require each detector/foil response to change by at most 10% between successive configurations.
These differences screen ray-count and iteration sensitivity separately; they do not establish statistical independence or mesh convergence.
Do not interpret random-ray batch errors as independent CE uncertainty.
Each native run has a 120-second limit.

If the declared checks fail, retain the failure and do not launch normalized-source CE comparisons.
Do not relax budgets after observing results.
If they pass, first check normalized adjoint iteration sensitivity before CE comparison.
Require analytic constant-response and unequal-detector normalization controls.
Reject missing groups, nonfinite or negative flux, and zero response denominators.
Keep all existing CE precision and app admission gates unchanged.
