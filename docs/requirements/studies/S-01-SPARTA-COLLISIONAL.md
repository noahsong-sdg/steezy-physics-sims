# S-01: Matched collisional cylinder and staged density

## Matched model

Keep the independent SPARTA collisionless geometry, mass, temperature, initial distribution, and removal boundaries.
Use the same conditional VSS rate family as the Rust spatial reference.
Let omega = 0.863, Tref = 500 K, m = 7 u, and E = m g²/4.
For angular parameter alpha, define A2 = 4 alpha/[(alpha+1)(alpha+2)].
Let C_alpha be the total cross section at E=kTref from the viscosity collision integral.
Then SPARTA's reference diameter satisfies d² = C_alpha Gamma(2.5-omega)/pi.
Its rate is pi d² (4 kTref/m)^(omega-0.5) g^(2-2 omega)/Gamma(2.5-omega).
Independently check that rate against all 12 persisted Rust calibration rows before running.
Require relative agreement below 1e-12.

Define eta using the isotropic rate at thermal speed sigma = sqrt(kT/m).
Set initial number density to eta sigma/[K_iso(sigma) R].
This density is identical across angular cases at fixed eta.
Use Fnum = initial density times cylinder volume divided by the requested initial count.
Do not adapt particle weight or restore density after outflow.
Use SPARTA MCF collision counts and random partner selection.
Retain its native collision implementation and motion/collision order; do not modify the solver.

## Declared campaign

Use eta = 0.1, 1, 3, 10; alpha = 1, 1.5, 2; keys 1 through 4; final q=1.
Use these settings (N, steps, axial cells, radial cells):

- (16384, 80, 80, 24).
- (16384, 160, 80, 24).
- (16384, 160, 160, 48).
- (65536, 160, 160, 48).

There are 192 runs.
This is a staged comparison, not a claim that every cell has sufficient occupancy.
Record the uniform-density expected occupancy in the smallest axis cell and the mean occupancy.
Report the initial bulk viscosity mean-free-path and collision-time diagnostics separately from observed convergence.
The full conditional 10 Pa case has eta about 329 and remains outside this campaign.

## Declared checks

Require exact initial count, nonnegative final energy, no count increase, zero axisymmetric bad moves, and positive total accepted collisions.
Require accepted collisions not to exceed attempted collisions.
For each eta/alpha, compare adjacent settings by paired-key differences in survival and remaining energy.
Use six between-key standard errors plus 0.005 absolute, normalized by initial count and initial kT.
Preserve all failed screens without changing this budget.
For eta 0.1 and 1, compare the highest-count SPARTA group with the existing highest-count Rust group.
Use six pooled standard errors plus 0.005 absolute for survival and energy.
This compares independent spatial implementations under conditional inputs, not an experiment.
Keep collision-count differences as diagnostics because spatial/time partition and finite populations differ.

Reject stale, incomplete, duplicate, and nonfinite run records.
The existing collisionless log reader must still reject a log with positive collisions by default.
Its collisional mode must accept the same well-formed log without applying the zero-collision invariant.
Retain all inputs, logs, run metadata, rate preflight, timings, and memory results.
