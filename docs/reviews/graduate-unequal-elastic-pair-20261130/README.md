# Unequal-mass elastic recoil — 30 November 2026

## Result and physical scope

All 1080 rows pass the [declared kinematic criteria](../../requirements/studies/S-01-UNEQUAL-ELASTIC-PAIR.md).
The campaign includes equal masses, lithium-6/lithium-7, and electron/lithium-7 in both mass orders.
Maximum normalized momentum, energy, relative-speed, angle, and reconstruction errors are below 4.45e-16.
The budget is 1e-11.
The [evidence file](../../../output/graduate-unequal-elastic-pair-20261130/evidence.json) records residuals, source hashes, and all six rejected persisted-output controls.

This is a collision kinematics implementation, not a complete collision operator.
The angular law remains conditional.
No electron–lithium differential cross section, collision frequency, pair selection, or kinetic time evolution is admitted.
The original viscosity-calibrated rate remains an equal-mass neutral reference.
It must not be reused as an electron or isotope-mixture collision rate merely because this kernel accepts different masses.

## Root cause and implementation

The existing equal-mass kernel assigns half the scattered relative velocity to each partner.
That rule is incorrect when masses differ.
In simple terms, the lighter particle must change velocity more than the heavier particle for their exchanged momenta to cancel.

The new entry point uses the two mass fractions and applies opposite momentum increments.
It reuses the verified relative-velocity rotation without changing the existing equal-mass entry point.
Mass normalization avoids overflow when forming the mass fractions.
Nonpositive, nonfinite, or unrepresentable mass ratios are rejected.
The increment form avoids reconstructing small changes from a common center velocity.
This adds the required recoil relation without replacing collision selection, fitting new rates, or changing app behavior.

The original 216-row equal-mass campaign remains byte-identical.
A separate test compares the generalized equal-mass limit with the legacy kernel.

## Energy-transfer interpretation

For a stationary target, the maximum fractional projectile energy transfer is 4 m1 m2/(m1+m2) squared.
It occurs at backscatter in the center-of-mass frame.
For an electron and lithium-7, that fraction is 0.0003134251, or about 0.0313%.
A large angular deflection can therefore transfer only a small fraction of electron energy to a heavy target.
This explains why electron–neutral angular scattering alone does not establish rapid electron energy equilibration.

This bound assumes a stationary elastic target.
Moving targets can also transfer energy to the projectile.
Inelastic excitation, ionization, electron–electron collisions, and electric forcing require separate operators and data.
The bound does not determine an actual relaxation time or a Maxwellian electron distribution.

## Checks and reproduction

Build `scientific/continuous-extraction/unequal_elastic_pair.rs` with `rustc --edition=2021 -O`.
Run the binary without arguments and retain its CSV output.
Run `scientific/continuous-extraction/audit_unequal_elastic_pair.py` with NumPy in the scientific Python environment.
The auditor checks declared masses and incident velocities before evaluating conservation and geometry.
Build the same Rust driver with `rustc --edition=2021 --test` to run its 12 tests.
The tests cover analytic stationary-target recoil, mass scaling, equal-mass compatibility, and invalid inputs.

`rustc --edition=2021 --test scientific/continuous-extraction/neutral_closed_cell.rs` passes all 14 adjacent tests.
The legacy equal-mass campaign was rebuilt and compared byte-for-byte with its retained CSV.

## Next physical requirement

The closed-volume electron pilot still uses prescribed heating and assumed electron distributions.
This kernel supplies one prerequisite for electron–heavy-particle energy transfer and mixed-species kinetics.
It does not close electrical power delivery, inelastic energy loss, wall processes, or electron-distribution applicability.
These remain prerequisites for a defensible coupled discharge and separation prediction.

## Repository checks

`npm run typecheck`, `npm run typecheck:infrastructure`, `npm run build`, and `npm run check:site` pass.
`git diff --check` passes.
The build retains its existing large-chunk warning.
No production app code changed; no browser runtime check was required for this offline kernel.
