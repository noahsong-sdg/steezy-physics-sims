# Continuous extraction reference protocol

## Question and scope

Declare this protocol before the acceptance runs.
Determine how residence time changes product purity, light recovery, and product rate in a prescribed rotating neutral gas.
This reference supplies the missing open-inventory control for S-01.05 and S-01.06.
It does not close the discharge or predict Marathon equipment.
Keep it outside live app results until its numerical checks pass.

Use radius 0.12 m, temperature 500 K, diffusivity 0.02 m²/s, and masses 6 u and 7 u.
Use light feed fraction 0.0759 and prescribed angular speed 8,500 rad/s.
Use equal-volume radial cells in y = r²/R².
Feed each cell at the same number rate per unit volume.
This distributed injection is an explicit mixing assumption, not a resolved inlet.
Use inner collection for y < 0.5 and outer collection otherwise.
Apply the same removal frequency 1/τ to all cells.
Removal transfers atoms to the corresponding product or tails inventory without changing isotope identity.
There is no untracked loss, ionization, or retained ion reservoir in this neutral reference.

For each species, evolve cell inventory n with conservative radial transport A:

`dn/dt = A n + F x q - Λ n`.

Here F = 1/τ is total feed per second in units of one reference inventory.
The cell source weights q sum to one. Each weight is 1/Ncells.
The light source fraction is x; the heavy source fraction is 1-x.
Use the existing Scharfetter–Gummel radial rates with reflecting axis and wall boundaries.
Use backward Euler for transport, removal, and the constant source together.
Accumulate product and tails with the same implicit outlet fluxes.
Thus initial plus injected atoms equal remaining plus collected atoms for each species.
A zero outlet leaves rate-normalized recovery undefined, not zero.

## Declared campaign and controls

Start with one uniformly distributed reference inventory at the feed composition.
Run residence times τ = 0.05, 0.5, and 5 s for duration 5τ.
Refine cells through 32, 64, and 128; refine steps through 512, 1,024, and 2,048 separately.
Compare instantaneous product purity and product number rate at the final time.
Also compare integrated product purity and recovered light inventory divided by all available light inventory.
Report rates in reference inventories per second; no apparatus atom-rate claim applies.

Controls include zero rotation, equal isotope masses, no extraction, no feed, and a closed inventory.
Zero rotation and equal masses must preserve the feed composition in both outlets.
A uniform sink has analytic total inventory evolution independent of radial transport.
Check this identity for an initially empty vessel as well as a filled vessel.
Use an independently assembled continuous-time generator and matrix exponential for time comparisons.
Do not use the Rust tridiagonal solver as its own independent reference.

## Acceptance

Require normalized species-balance residual below 1e-10.
Require final separate spatial and temporal changes below 1% for declared nonzero purity, recovery, and rate scales.
Use the finer result as the scale; report zero cases separately.
Require independent continuous-time output agreement below 1% at the finest tested time resolution.
Keep numerical error separate from mixing, outlet, fixed-temperature, and prescribed-rotation assumptions.
Passing these checks admits only this open-inventory reference.
Device throughput, coupled momentum/energy exchange, discharge applicability, and product-assay validation remain open.
Retain failed results and exact source identities in `output/graduate-continuous-reference-20261129`.
