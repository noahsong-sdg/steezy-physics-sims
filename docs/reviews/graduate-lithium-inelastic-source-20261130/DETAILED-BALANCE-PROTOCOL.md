# Local lithium state and detailed-balance protocol

Date: 30 November 2026. Status: declared before conversion and population calculations.

## Question and scope

Do the acquired type-3 ADF04 state and collision-strength conventions produce the expected closed collision equilibrium?
Use only the retained neutral-lithium source with SHA-256 `ab476d2df05c674c1369d25b09901963f16c6fe026b8baa44c1318a12203ec0a`.
Keep its values and derived rates local under the [recorded personal-use terms](../graduate-lithium-adas-20261130/README.md).
Do not connect this study to the app or redistribute a populated coefficient table.

Use the native temperature nodes within 0.5–20 eV in temperature units.
Do not interpolate or extrapolate the source.
Use nine neutral levels and all 36 excitation pairs.
Check statistical weights and level-energy units against the official ADF04 manual before conversion.
Type 3 supplies Maxwellian effective collision strengths, not incident-energy cross sections.

Assume a maintained Maxwellian electron bath and a fixed total neutral inventory.
For this first verification, omit ionization, spontaneous radiation, transport, and photon absorption explicitly.
These omissions define a closed mathematical control, not a discharge prediction.
Do not fit input values to force an equilibrium match.

## Required calculations

Convert paired upward and downward rates with the manual's normalization and detailed-balance convention.
Form the nine-state population generator using inflow and outflow terms.
Check that off-diagonal rates are nonnegative and each population-column sum is zero within floating-point rounding.
Normalize rates by the maximum loss frequency before solving the equilibrium system.
Record that normalization, so it cannot change the relative rates or the stationary distribution.

Calculate the stationary populations in Rust.
Compare them with an independent SciPy linear-system solution and the normalized Boltzmann distribution.
Use maximum absolute population difference <= 1e-10 for each independent comparison.
Require unit total population within 1e-12 and no population below -1e-12.
Check each detailed-balance pair with normalized relative residual <= 1e-10 where both fluxes are representable.
Reject an unrepresentable positive flux rather than silently treating it as zero.

These criteria verify conversion and numerical implementation only.
A detailed-balance relation imposed during rate construction is not an independent physical test of the collision strengths.
The Boltzmann comparison tests state indexing, statistical weights, energy conversion, and matrix assembly.
Do not use successful equilibrium checks as evidence for radiation balance or real state populations.

## Controls and evidence

Include an analytic two-level fixture and a three-level fixture with known equilibrium.
Include changed statistical weights, transposed source states, stale source hashes, and altered units as failure controls.
Preserve raw source identity, manual citation, exact conversion constants, code revision, commands, and private outputs.
Report aggregate checks publicly without redistributing the restricted rates.
Add radiation, open charge inventory, and electron-energy feedback only in later bounded studies with their own physical assumptions.
