# S-01: Axisymmetric particle-weighting check

## Question

Can radial particle weighting improve axis-cell sampling while preserving the declared global observables?
This is a numerical study of the existing conditional single-species model.
It does not qualify physical lithium scattering or the proposed 10 Pa condition.

## Method

Use the qualified native SPARTA executable and the matched cylinder inputs.
Set `global weight cell radius/only` before particle creation.
The cell weight is its midpoint radius, r_c.
Set Fnum = density times 2 pi R L divided by the requested particle count.
The physical number represented by a particle in that cell is Fnum times r_c.
For uniform radial and axial spacing, cell volume divided by r_c is constant.
Thus initial computational occupancy is uniform across cells, while physical density is uniform in swept volume.
Use counts divisible by the cell count to remove initial integer-allocation variation.

Integrate `nrho` and `kerho` over swept cell volumes for physical number and kinetic energy.
Normalize both by prescribed initial physical number; also divide energy by kT.
Do not interpret raw particle count as physical inventory after weighting.
Cloning and deletion conserve these quantities in expectation, not on each trajectory.
Use independent run keys to estimate sampling error.

## Declared campaign

Keep four keys, final q=1, the initial distribution, and absorbing boundaries.
Use these settings (particle count, steps, axial cells, radial cells):

- (30720, 80, 80, 24).
- (30720, 160, 80, 24).
- (122880, 160, 80, 24).
- (122880, 160, 160, 48).

Each setting has a collisionless isotropic case and collisional strengths 0.1, 1, and 10 with angular parameters 1, 1.5, and 2.
There are 160 runs.
The initial occupancy is 16, 16, 64, and 16 particles per cell, including the axis cells.
This does not guarantee adequate occupancy after removal.

## Criteria

Require exact requested initial computational count and initial physical inventory within relative error 1e-12.
Require nonnegative finite physical inventory and energy and zero axisymmetric bad moves.
Require zero collisions in collisionless cases and positive accepted collisions otherwise.
Require accepted collisions not to exceed attempted collisions.
Compare adjacent settings using paired-key differences for normalized inventory and energy.
Use six between-key standard errors plus 0.005 absolute.
Compare collisionless groups with the independent analytic cylinder reference using the same budget.
Compare the final weighted group with the existing highest-count unweighted SPARTA groups at each matched strength and angular parameter.
Use six pooled standard errors plus 0.005 absolute.
Report initial energy against 1.5 using six standard errors plus 0.005.
Preserve failures and do not widen budgets.

Retain source and executable identities, inputs, logs, timings, and memory measurements.
Reject stale, missing, duplicate, and nonfinite output.
Passing global checks does not establish local distribution accuracy or full-density convergence.

## Sources

- [SPARTA weighting](https://sparta.github.io/doc/global.html).
- [SPARTA density and energy-density observables](https://sparta.github.io/doc/compute_grid.html).
- Native source: grid.cpp weight_one; create_particles.cpp create_local; particle.cpp pre_weight and post_weight; compute_grid.cpp normalization.
