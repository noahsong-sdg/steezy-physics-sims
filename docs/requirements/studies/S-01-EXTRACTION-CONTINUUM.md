# S-01: Steady extraction continuum comparison

## Question and model

Does the radial finite-volume reference approach the continuum solution for its prescribed feed and removal model?
Use the existing neutral reference at 500 K, radius 0.12 m, and angular speed 8500 rad/s.
Use masses 6 u and 7 u, light feed fraction 0.0759, and diffusivity 0.02 square metres per second.
Use residence times 0.05, 0.5, and 5 seconds.
Normalize total feed to 1/tau and steady total inventory to one.
The product samples the inner half of cylinder volume; tails sample the outer half.
Both regions remove inventory at rate 1/tau.

Let x = r squared / R squared, and let y be species inventory per unit x.
Let a = 4 D/R squared and beta = m Omega squared R squared /(2 k T).
The outward species flux is F = a x (beta y - dy/dx).
Steady continuity gives dF/dx = feed_fraction/tau - y/tau.
Use F(0) = F(1) = 0; require finite density at the axis.
Thus, the species integral equals its feed fraction.
Product rate is the integral from x=0 to 0.5 divided by tau.
Steady recovery equals light product rate divided by light feed rate.
Steady recovery differs from startup recovery over a finite collection interval.

## Numerical comparison and declared criteria

Run the existing Rust radial step to 30 residence times with 4096 steps.
Use 32, 64, 128, and 256 cells.
Initial species inventory equals its feed fraction and is uniform in volume.
Solve the independent continuum equations with SciPy boundary-value collocation.
Treat the axis with the solver's singular-term matrix; do not remove a finite inner cylinder.
Use initial meshes of 65 and 129 points with tolerances 1e-7 and 1e-9.
Compare continuum observables between these settings to relative tolerance 1e-6.
Require continuum species balance below 1e-8 and nonnegative density.
Require finest Rust relative differences below 0.002 for product purity, light recovery, and total product rate.
Require Rust species balance below 1e-10.
Require error to decrease with cell refinement, with a 1e-9 numerical-indifference allowance.
Reject stale schemas, missing rows, duplicate rows, nonfinite values, and undeclared cases.

This test cannot qualify diffusivity, physical feed geometry, wall losses, or extraction hydrodynamics.
No app integration follows from numerical agreement alone.
