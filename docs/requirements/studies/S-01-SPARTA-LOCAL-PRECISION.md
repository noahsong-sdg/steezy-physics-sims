# S-01: Local relative budgets and particle-count refinement

## Scope

Continue the conditional radial-weighting study with larger populations and eight independent keys.
Keep the existing four annuli, five sample times, and three raw moments.
Use collision strengths 0, 1, and 10 with angular parameter 1.
There are 96 runs.
Use these settings (particles, steps, axial cells, radial cells):

- (122880, 160, 80, 24).
- (122880, 320, 80, 24).
- (491520, 320, 80, 24).
- (491520, 320, 160, 48).

The initial occupancy is 64, 64, 256, and 64 particles per cell.
Final occupancy remains a measured diagnostic.
Keep the native executable and conditional law unchanged.
Derive inputs from retained local-study inputs with exact command checks.
Retain the template file identities and all changed commands.

## Declared relative budgets

For each collisionless local moment, let A be its positive analytic value.
Require absolute mean error <= six between-run standard errors plus 0.01 A.
For the final setting, also require six standard errors <= 0.05 A.
The first check tests agreement. The second prevents large sampling error from hiding insufficient precision.
The 5% precision budget is an initial local numerical target, not an engineering design tolerance.

For each adjacent-setting local comparison, let C be the absolute coarse mean.
Require absolute paired mean difference <= six paired standard errors plus 0.01 C.
For each final-setting collisional local moment, let M be its positive mean.
Require six between-run standard errors <= 0.05 M.
Treat zero or nonpositive reference scales as invalid for these declared relative checks.
All moments in this campaign have positive population expectations.
Use the same normalization and parser invariants as the previous local study.
Keep failures and do not change these budgets after observing results.

Estimate uncertainty from eight independent runs, not from cloned particles.
Report final cell occupancy, measured memory, and observed timing.
Do not call these finite screens asymptotic convergence or experimental validation.
Local distribution shape, other angular laws, full-density resolution, drive, and material wall interaction remain open.
