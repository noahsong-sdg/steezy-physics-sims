# S-01: Local weighted inventory and velocity moments

## Question and derivation

Do radial weighting and cell refinement preserve local inventory and directional kinetic-energy moments?
Use the qualified cylinder with absorbing boundaries, no drive, and no feed.
Partition the final radial position into four annuli with boundaries r/R = 0, 0.25, 0.5, 0.75, 1.
Integrate over the full axial length.

Let q = sigma t/R, ell = L/R, and b be a final disk radius divided by R.
For transverse speed u sigma, the displacement is d = q u.
The allowed initial positions occupy the overlap of a unit disk and a disk of radius b displaced by d.
A straight path whose initial and final points are inside the cylinder cannot cross its convex boundary.
Thus the overlap gives the surviving inventory inside the final disk.

Define A_b(d) as that overlap area divided by pi.
For d <= 1-b, A_b = b squared.
For d >= 1+b, A_b = 0.
Between those limits, use the two-circle intersection formula.
Define S_b = integral u exp(-u squared/2) A_b(q u) du.
Define M_b = integral u cubed exp(-u squared/2) A_b(q u) du.
Use the independent axial survival S_z and axial squared-velocity moment M_z from the existing ballistic reference.
For annulus a to b, normalized number is (S_b-S_a) S_z.
Normalized axial energy is (S_b-S_a) M_z/2.
Normalized transverse energy is (M_b-M_a) S_z/2.
Energy normalization is initial physical number times kT.
These are raw directional energy moments. Do not call them temperatures after removal creates a flow or anisotropic distribution.

## Campaign declared before runs

Use the four settings from the radial-weighting campaign, four independent keys, and final q=1.
Use collision strengths 0, 1, and 10 with angular parameter 1.
There are 48 runs.
Output at q = 0, 0.25, 0.5, 0.75, 1.
Retain physical inventory, axial energy, and transverse energy for each annulus.
Retain the fraction of empty cells, the fraction with fewer than two particles, and the mean axis-cell particle count.
Particle counts are diagnostics; they do not establish statistical independence of clones.
Estimate uncertainty across independent runs, not across particles within a run.

## Criteria

For collisionless runs, compare each local moment with the independent overlap reference.
For every case, compare adjacent settings through paired-key differences.
Use six between-key standard errors plus 0.005 absolute in the declared normalization.
Keep budgets fixed after observing results.
Check that annular sums reproduce the existing global analytic reference to absolute error below 1e-10.
At initial time, require annular inventory fractions equal to their area fractions within absolute error 1e-12.
Require nonnegative finite energies and inventory, valid integer computational counts, and valid occupancy fractions.
Require zero axisymmetric bad moves and the applicable collision summary.
Reject stale schemas, missing times, duplicate times, and nonfinite values.

Passing these moment checks does not establish a complete local velocity distribution, independent clone statistics, or full-density convergence.
Record the largest observed differences, sampling errors, and occupancy limits.
Retain raw outputs, inputs, source identities, and failed checks.
