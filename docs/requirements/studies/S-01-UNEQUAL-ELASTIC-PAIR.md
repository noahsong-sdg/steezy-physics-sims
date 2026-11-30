# S-01: Unequal-mass elastic recoil

## Question and derivation

Can the conditional pair kernel conserve momentum and kinetic energy for isotope and electron–lithium masses?
The existing kernel splits the relative velocity equally and therefore applies only to equal masses.
Keep its conditional angular law; do not assign that law to measured electron–lithium collisions.
No collision frequency, cross section, pair selection, or kinetic time evolution is supplied here.

Let g = v1 - v2, total mass M = m1 + m2, and center velocity V = (m1 v1 + m2 v2)/M.
Rotate g to gprime without changing its magnitude.
Then v1prime = V + (m2/M) gprime and v2prime = V - (m1/M) gprime.
Implement the equivalent increment form: v1prime = v1 + (m2/M)(gprime-g), v2prime = v2 - (m1/M)(gprime-g).
This form avoids reconstructing a small velocity from a large center velocity.
Normalize masses before forming weights to avoid overflow in their sum.
Require finite positive masses and representable nonzero weights.

For a stationary second particle and a backscatter, the first particle loses fraction 4 m1 m2/M squared of its kinetic energy.
The second particle receives that energy.
The formula distinguishes a large angular deflection from large energy transfer when masses differ strongly.

## Declared campaign and criteria

Use mass pairs (1,1), (6,7), (7,6), (electron mass/u,7), and the reversed electron–lithium pair.
Use six incident velocity pairs: zero; common drift; opposing axial velocities; opposing transverse velocities; an oblique pair; and electron-scale incidence.
Use the existing alpha values 1, 1.5, 2; polar samples 0, 0.5, 1; and azimuth samples 0, 0.25, 0.5, 0.75.
There are 1080 declared rows.
Require normalized momentum, kinetic energy, relative-speed, and scattering-angle residuals below 1e-11.
Use actual incident momentum-magnitude and kinetic-energy scales, not the possibly zero net momentum.
Zero incident speed and zero energy require exact unchanged velocities.
Independently calculate center velocity and post-collision mass-weighted reconstruction in Python.
Require normalized velocity reconstruction error below 1e-11.
Test analytic stationary-target backscatter, common mass scaling, invalid masses, and unchanged equal-mass results.
Keep all legacy equal-mass campaign outputs byte-identical.
Reject stale schemas, missing/duplicate cases, nonfinite rows, changed inputs, and undeclared mass pairs.

This is an elastic kinematic reference only.
It cannot establish energy relaxation, Maxwellian electrons, physical differential cross sections, ionization, or discharge power.
