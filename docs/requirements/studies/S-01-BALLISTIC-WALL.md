# S-01: Collisionless absorbing-cylinder reference

## Question and scope

How does first-wall loss change when collisions cannot maintain a Maxwellian velocity distribution?
Use noninteracting atoms, uniform initial positions, and independent Maxwellian initial velocities.
Every atom sticks at its first wall hit. There is no emission, reflection, feed, force, or gas bath.
This is a collisionless limiting reference, not the complete separator or a collisional-to-kinetic transition model.

## Derivation

For a cylinder, radial and axial motion are independent.
For displacement d, radial survival equals the overlap area of two radius-R disks separated by d, divided by pi R².
For axial displacement z, axial survival equals `max(1 − |z|/L, 0)`.
The cylinder is convex: an atom survives until t if its straight-line endpoint remains inside it.
Thus these spatial overlap fractions also describe first-hit survival.

Let sigma² = kT/m, q = sigma t/R, and ell = L/R.
Integrate radial speed u with Rayleigh weight `u exp(−u²/2)`.
Integrate absolute axial speed v with half-normal weight `sqrt(2/pi) exp(−v²/2)`.
Denote survival integrals by Sr and Sz and their speed-squared moments by Mr and Mz.
Then survival is `S = Sr Sz`, and surviving kinetic energy per initial atom in kT units is `E = (Mr Sz + Sr Mz)/2`.
Captured fraction is `1 − S`; captured energy is `1.5 − E`.
These energy fractions do not include phase or binding energy.

The uniform fixed-Maxwellian loss model instead gives `Sbox = exp[−(2 + 2/ell) q/sqrt(2pi)]`.
Both models have this same initial survival slope.
At later times the collisionless survivor distribution need not remain Maxwellian.

## Declared checks

Use ell = 1 and 20/3, q = 0, 0.01, 0.1, 0.5, 1, 2, 5, 10, 100, and midpoint counts 128, 512, 2048.
The campaign has 54 rows.
For integration, truncate speed at the smaller geometric limit or 12 sigma.
The discarded radial probability is at most exp(−72); its speed-squared moment is at most 146 exp(−72).
The axial discarded moments are also negligible at the declared numerical budgets.
Keep this numerical truncation separate from physical approximation error.

Before the run, declare:

- Independent SciPy quadrature and 512-to-2048 refinement differences below 1e-4 for survival and E, normalized by initial atoms and initial kT.
- Survival within [0,1] and E within [0,1.5], allowing 1e-4 quadrature error.
- Exact initial limits S=1 and E=1.5.
- Monotone survival and energy in time at each resolution, allowing 1e-4 quadrature error.
- Initial slope agreement within 0.005 relative error using q=0.0001 and 0.0002 at 8192 midpoints.
- Rejection of negative/nonfinite time, nonpositive aspect ratio, and zero midpoint count.
- Rejection of stale schemas, missing rows, duplicate rows, and nonfinite persisted values.

The independent reference integrates the spatial overlap against Gaussian velocity weights.
No source parameters are fitted. Numerical acceptance does not validate the assumed real surface law.
