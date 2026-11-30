# S-01: Equal-mass elastic neutral scattering

## Scope and execution path

The existing neutral-law reference supplies collision-rate and angular formulas but no post-collision velocities.
The charged-particle pair kernel uses a Coulomb scattering law and requires positive charge identifiers.
Do not use its angular law for neutral atoms.
Add an equal-mass elastic pair operation to the existing offline neutral-law module.
Reuse that module's VSS cosine law. Do not duplicate the collision calibration.
No timestep, collision selection, cell partition, wall response, or device prediction is included here.

## Equations

For incident velocities v1 and v2, let V = (v1+v2)/2 and g = v1-v2.
Keep V and |g| fixed. Rotate g by cosine c = 2 u^(1/alpha)-1 and azimuth 2 pi w.
The outgoing velocities are V+g'/2 and V-g'/2.
This preserves pair momentum and kinetic energy for equal masses.
Use a transverse orthonormal basis built from the Cartesian axis least aligned with g.
For g = 0, return both input velocities unchanged.
Reject nonfinite inputs and invalid uniform samples before this zero-speed return.

## Declared campaign and gates

Use alpha = 1, 1.5, 2; u = 0, 0.5, 1; and w = 0, 0.25, 0.5, 0.75.
Use six incident pairs: zero velocities, equal drifting velocities, axial relative motion, transverse relative motion, diagonal motion, and near-axial motion.
There are 216 rows.
An independent NumPy analysis checks momentum, total squared speed, relative speed, and the angle between incident and outgoing relative velocities.
Normalize conservation residuals by max(1, the relevant incident norm or energy).
Require all residuals below 1e-12. For zero relative speed, require unchanged velocities exactly.
At u = 0.5, average the four azimuths and require zero transverse mean within 1e-12 of the incident speed scale.
Reject stale, incomplete, duplicate, and nonfinite persisted data.
Add tests for zero-speed identity, invalid inputs, conservation on axes and generic directions, and Galilean covariance.
A Galilean shift adds the same velocity to both particles; it must not change their relative scattering.
Retain the old 12-row calibration output byte-for-byte.

The angular law follows the SPARTA VSS model definition, not a measured lithium differential cross section.
Source: https://sparta.github.io/doc/collide.html
Implementation cross-check: https://raw.githubusercontent.com/sparta/sparta/master/src/collide_vss.cpp
A passing elastic-pair reference does not establish collision frequency or a gas evolution model.
