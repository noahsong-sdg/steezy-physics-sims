# Default rotor resonance-column protocol

Date: 30 November 2026. Status: declared before extraction and column calculations.

## Input trace

Read `DEFAULT_FUEL_CENTRIFUGE` and `FUEL_PAIRS` directly from `src/fuel-centrifuge.ts` through TypeScript.
Preserve the extracted inputs and source identity.
The existing rotor defines neutral inventory as `pressurePa * volume / (k_B * gasK)`.
Therefore neutral number density in the uniform reference is `pressurePa / (k_B * gasK)`.
Do not multiply that density by `1 - ionFraction` again.

Use the heavy-lithium fraction and mass supplied by the same default configuration.
Use diameter `2 * radiusM` and axial length `lengthM` as two reference sightlines.
These are uniform, stationary reference columns, not resolved evolving device paths.
Do not claim that the assumed pressure and temperature describe an achievable lithium-vapour state.

## Cases and checks

Use pressure multipliers 0.01, 1, and 100 relative to the current default.
Use kinetic temperatures equal to the default gas temperature, 1000 K, and 3000 K.
Use heavy-neutral ground-state fractions 1, 1e-3, and 1e-6.
These fractions are scenario controls, not inferred state populations.
Calculate both sightlines, giving 54 cases if the three temperatures are distinct.
Reject duplicate temperature controls rather than silently reducing the case set.

Reuse the verified Rust resonance cross-section calculation for each public NIST component.
For heavy ground-state column `N`, form peak-opacity bounds:

`N * max(σ₀1, σ₀2) <= max_frequency τ <= N * (σ₀1 + σ₀2)`.

Classify an upper bound no greater than 0.1 as within the declared doublet screen.
Classify a lower bound greater than 0.1 as excluded by at least one component.
Otherwise retain an unresolved profile-overlap classification.
Passing the heavy-doublet screen does not establish optical thinness for the light isotope or other lines.

Compare the pressure-based column with an independent neutral-inventory/volume calculation.
Require relative difference no greater than 1e-12 for all 54 cases.
Test pressure, path-length, and ground-fraction scaling and the neutral-pressure convention.
Record the ground-state fraction required to satisfy the conservative doublet screen at default pressure and temperature.
Keep numerical values conditional and do not change the physical app-admission gate.

## Decision

Use this study to assess whether the existing photon-escape assumption is supported by the declared scenario inputs.
Do not estimate actual escaping power from a sightline optical depth alone.
A real assessment requires neutral profiles, state populations, isotope-resolved spectroscopy, geometry, and boundary conditions.
