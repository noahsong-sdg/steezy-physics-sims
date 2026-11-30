# S-01: Closed homogeneous neutral cell

## Scope and method

Test the conditional equal-mass collision law through a continuous-time stochastic cell model.
There are no positions, walls, forces, feed, or spatial gradients.
This homogeneous calculation cannot establish a spatial cell-size criterion.
Use the existing elastic pair operation and Philox generator.
Keep independent initial Gaussian components with unit variance; do not remove drift or rescale sampled energy.

Let N be the numerical particle count and beta = 2 - 2 omega = 0.274.
Scale time by the number density times the isotropic rate coefficient at unit speed.
Each unordered pair then has intensity K_alpha(g)/N, where K_alpha(g) = rate(g,alpha)/rate(1,1).
This N denominator is the finite numerical weight convention. Do not replace N-1 with N in the expected event count.
The pair kinetic energy bounds every relative speed by sqrt(2 sum |v|²).
Use this invariant upper bound, with a 1e-10 roundoff margin, to construct a constant majorant rate.
A majorant is an upper bound used for rejection sampling.
Draw exponential waiting times at total intensity (N-1) Kmax/2.
Choose two distinct particles uniformly and accept with probability K(g)/Kmax.
For accepted events, apply the verified VSS elastic update.
This Poisson thinning construction gives the declared pair intensities without a fixed collision timestep.
Reject a violated majorant; never clip its acceptance probability.

## Declared campaign and checks

Use N = 128 and 512, alpha = 1, 1.5, 2, Philox keys 1 through 16, and output times 0 and 5.
There are 96 histories and 192 rows.
Require normalized momentum and kinetic-energy drift below 1e-11 for every history.
Require accepted events not to exceed attempted events.
Require reproducible output with the same key and rejection of invalid count, alpha, or duration.

For independent unit Gaussian velocities, the relative speed density is g² exp(-g²/4)/(2 sqrt(pi)).
Compute its mean K(g) by independent SciPy quadrature.
The expected accepted count is (N-1) time mean(K)/2.
For each N/alpha group, compare its 16-history mean with this expectation.
Declare a budget of six between-history standard errors plus 0.002 times the expected count.
This statistical screen does not treat events within a history as independent Poisson observations.

At both output times, compare group means of vx, vy, vz, vx², vy², vz², and |v|⁴ with 0, 0, 0, 1, 1, 1, 15.
Use six between-history standard errors plus 0.002 times max(1, the expected moment).
The Gaussian product distribution is stationary: each collision preserves pair energy, and the angle law depends only on relative angle.
Retain the finite-sample initial moment variations. Do not normalize them away.
Reject stale, incomplete, duplicate, and nonfinite persisted rows.

Passing these checks verifies this homogeneous stochastic model only.
Physical angular calibration, spatial transport, and absorbing-cylinder density-transition checks remain open.
Model reference: https://sparta.github.io/doc/collide.html
