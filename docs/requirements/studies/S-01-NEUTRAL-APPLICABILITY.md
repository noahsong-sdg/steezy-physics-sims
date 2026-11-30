# Neutral open-flow applicability screen

## Purpose and declared mapping

Declare this screen before running it.
The thermal reference has numerical evidence but no admitted density, phase, or wall-transport closure.
Assess its six finest endpoints under an explicit mapping to the earlier synthetic lithium inventory.
Use initial mean neutral pressure 10 Pa, initial temperature 500 K, radius 0.12 m, and length 0.8 m.
The reference inventory stays one, so mapped mean pressure is `10 T/500 Pa`.
This mapping is conditional. It does not establish an apparatus density.
Use natural-mixture mean mass `(0.0759×6 + 0.9241×7) u` as a bulk transport proxy.
Wall temperature is 500 K in the new thermal cases.
The existing app's separate liner reference can have another temperature; do not replace it with this wall condition.

## Quantities and source admission

Use the NIST WebBook/Hicks lithium vapor-pressure fit only within 298.14–1599.99 K.
Its output is in bar; convert to Pa.
Report gas-temperature saturation ratio and wall incident/equilibrium-return flux ratio separately.
For Maxwellian gas at Tg and a wall at Tw, the uniform-box normal arrival speed is `sqrt(k Tg/(2πm))`.
The return/arrival flux ratio is `r = [p_sat(Tw)/p_gas] sqrt(Tg/Tw)`.
This comparison assumes an equilibrium pure-lithium surface reference.
It does not provide a measured sticking probability or an evaporation rate law for an actual surface.

As a conditional sensitivity, define a closed, uniform, fixed-temperature box with the same volume and total side/end area.
Let a common sticking/evaporation multiplier α act on both reference fluxes.
The initial fractional inventory loss over one residence time is `(1-r)[1-exp(-α A v_normal τ/V)]`.
Derive the α value that gives 1% loss when that value exists.
This is a reference calculation, not a loss prediction for the rotating, fed vessel.
Do not select a plausible α without material and surface evidence.

Use the Bouledroua 2006 dilute monatomic lithium viscosity and conductivity fits over 100–3000 K.
Use the Sharipov/Seleznev viscosity-based mean-free-path convention.
Report bulk radius Knudsen number, radial Cv/Cp conduction times, axial Cp conduction time, and their residence-time ratios.
These proxies do not determine local density gradients, a surface boundary layer, mixing, isotope diffusivity, or wall conductance.

## Checks and decision

Compare the Rust vapor-pressure calculation with the existing TypeScript function on all endpoints and fit boundaries.
Check inverse isobars, pressure scaling, dimensional ratios, and invalid fit inputs.
Use independent Python calculations and quadrature of the half-range Maxwellian arrival flux.
Require relative formula agreement below 1e-10; handle zero and unavailable quantities explicitly.
This is a numerical diagnostic criterion, not physical admission.
Record source URLs, retrieved document hashes, results, code identities, and unresolved properties in `output/graduate-neutral-applicability-20261129`.
Keep phase-loss, wall-transfer, and local continuum applicability open where evidence is missing.
