# Local wall particle, momentum, and energy moments

## Scope and execution path

The uniform surface reference removes bulk-average energy and angular momentum per captured atom.
Its thermal extension inherits that mixed-volume convention.
Do not replace it with a local wall law without changing its spatial closure.
The existing gas–wall review derives Maxwellian incidence moments, but the current Rust references lack a local implementation.
Add a separate boundary reference before coupling these models.

Assume an atomic Maxwellian at the wall, zero mean normal velocity, and one tangential drift u.
Density means local wall-side density, not volume-mean density.
Use a fully diffuse outward population with wall temperature and wall tangential velocity.
Prescribe its particle flux independently. Do not infer evaporation from it.
No sticking, binding energy, latent heat, film area, or collision-layer correction is admitted.

## Derivation

For normal velocity v > 0, weight the distribution by v.
The incident particle flux is `J = n sqrt(kB T / (2 pi m))`.
The incident normal energy per crossing atom is kB T.
The two tangential thermal degrees contribute another kB T.
The incident laboratory energy per atom is therefore `2 kB T + m u² / 2`.
The incident angular momentum per atom at radius r is `r m u`.

For a prescribed outward flux Jo, replace T and u with Tw and uw.
Positive net flux points from gas to wall:

- Particle flux: `J - Jo`.
- Angular momentum flux: `r m (J u - Jo uw)`.
- Laboratory energy flux: `J (2 kB T + m u²/2) - Jo (2 kB Tw + m uw²/2)`.

At equal incident and outward particle flux, wall mechanical power is `uw m J (u - uw)`.
Subtract that power from laboratory energy transfer to obtain wall-frame heat:

`J [2 kB (T - Tw) + m (u - uw)² / 2]`.

This heat identity applies to equal particle flux.
For net deposition, include wall inventory, mass energy, and binding before claiming wall heat.
The formulas do not establish a Maxwellian at the actual separator wall.

## Declared checks

Use T and Tw of 300, 500, and 1000 K; masses 6u and 7u; densities 1e15 and 1e20 m^-3.
Use gas tangential speeds -1020, 0, and 1020 m/s, and wall speeds -500, 0, and 500 m/s.
Use outward/incident particle ratios 0, 0.5, 1, and 2, with radius 0.12 m.
This gives 1296 rows.

Compare every moment with direct independent Gaussian quadrature.
Normalize signed differences by the sum of absolute incoming and outgoing moment magnitudes.
Use J for particle normalization, J m r (sqrt(kT/m) + |u| + |uw|) for angular normalization,
and the incoming plus outgoing energy magnitudes for energy normalization.
Require normalized errors below 1e-10.
Check stationary equilibrium, torque reversal, tangential Galilean transformation, zero density, invalid inputs, and the equal-flux heat identity.
Reject stale, duplicate, missing, and nonfinite campaign inputs.
Keep the app and previous reference outputs unchanged.

## References

The [existing wall derivation](../../reviews/v56-gas-wall-physics.md) supplies the execution-path context.
[NASA TM-88786, Appendix B](https://ntrs.nasa.gov/api/citations/19860022180/downloads/19860022180.pdf) provides the Maxwellian energy-flux context.
Use direct quadrature as the numerical comparison, not source attribution as a numerical pass.
