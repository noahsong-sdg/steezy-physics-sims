# S-01: Closed isotope-mixture heat exchange

## Model and exact finite-population comparison

Use two equal-size particle groups with mass pairs (1,1) and (6,7), in arbitrary consistent mass units.
Set Boltzmann constant to one and initial temperatures to 2 and 0.5.
Create antithetic Gaussian velocities within each group, then normalize each group's kinetic energy.
Each group initially has zero momentum and its exact declared temperature.
Use only collisions between groups, with constant total event intensity N/2 per unit time.
Each event selects one particle uniformly from each group and uses the verified unequal-mass kernel.
Use alpha = 1 and 2 as conditional angular laws.
No viscosity fit or physical electron collision rate applies to this test.

Finite particle populations develop correlated species momenta even when total momentum is zero.
The continuum two-temperature formula alone therefore is not the exact finite-population reference.
Let A and B be species kinetic energies, S = squared total momentum of species A, and nA = nB = N/2.
Let M = mA + mB, mu = mA mB/M, c = mean scattering cosine = (alpha-1)/(alpha+1), and lambda = N/2.
Total momentum is zero, so species B momentum is minus species A momentum.
Uniform pair selection gives the following exact expectation equations:

- dA/dt = lambda mu (c-1)/M [2 A/nA - 2 B/nB - (mB-mA) S/(nA nB mA mB)].
- dB/dt = -dA/dt.
- dS/dt = 2 lambda (1-c) [-mu S(1/(nA mA)+1/(nB mB)) + mu squared (2 A/(nA mA)+2 B/(nB mB)+2 S/(nA nB mA mB))].

These equations are linear in the expected moments.
Solve them independently with a matrix exponential, starting from A = 3 nA, B = 0.75 nB, and S = 0.
Compare reported temperatures 2 A/(3 nA), 2 B/(3 nB), and S/N.
These temperature parameters use laboratory-frame velocity second moments.
They include fluctuating species bulk motion, rather than subtracting each realization's species mean velocity.
Do not interpret moment agreement as proof that either distribution remains Maxwellian.

## Declared campaign and criteria

Use N = 512 and 8192, independent keys 1 through 16, and snapshot times 0, 1, 5.
There are 128 runs and 384 rows.
Use exact exponential event waiting times; retain the next event across snapshot boundaries.
Require each run's normalized total-energy and momentum errors below 1e-11.
Require initial temperatures and zero species momentum square within 1e-12 absolute.
For each moment and collision-count mean, require agreement within six estimated standard errors plus 0.002 max(1, absolute reference).
Use sample standard deviation across independent runs, divided by square root of run count.
Require final fine-population temperature precision of six standard errors below 5% of equilibrium temperature 1.25.
Record species-momentum precision separately; no 5% precision claim applies to that fluctuating squared moment.
Reject stale schemas, missing/duplicate cases, nonfinite values, noninteger event counts, and undeclared settings.
Retain failures without widening thresholds.

No spatial mixing, physical cross section, wall exchange, inelastic channel, electron distribution, or discharge closure is qualified.
