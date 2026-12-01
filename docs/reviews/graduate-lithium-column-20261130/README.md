# Rotor inputs and resonance-column assessment

Date: 30 November 2026. Status: column checks pass; most conditional opacity cases fail the screen.

## Finding

The default uniform reference does not support unrestricted resonance-photon escape across the two assessed sightlines at the declared ground-state fractions.
At default pressure and temperature, even a heavy-neutral ground-state fraction of 1e-6 exceeds the optical-depth 0.1 screen.
This is a conditional calculation from app inputs, not a measurement of a real device.

The 54-case sweep has nine cases within the heavy-doublet bound and 45 cases excluded by at least one component.
None requires the unresolved profile-overlap classification.
All 54 column arithmetic checks pass their fixed 1e-12 relative criterion.
The passing numerical status must not be read as passing the physical opacity screen.

## Input trace and column definition

The [export script](../../../scripts/probe-lithium-column.ts) imports the current TypeScript defaults directly.
It records the source hash in the [input snapshot](inputs.json).
The analysis rejects a snapshot after that source changes.

The rotor computes neutral inventory from neutral pressure, volume, and gas temperature.
It then derives total charged-plus-neutral inventory through the supplied ion fraction.
This distinction matters: multiplying the pressure-based neutral density by `1 - ionFraction` would count the neutral fraction twice.
The new analysis preserves the existing convention.

The default values are pressure 10 Pa, temperature 500 K, radius 0.12 m, and length 0.8 m.
The reference sightlines are the 0.24 m diameter and the 0.8 m axial path.
The heavy-neutral fraction is 0.9241.
The mass comes from the existing heavy-lithium input, rather than the previous idealized seven-unit mass.

For a uniform reference:

`N_ground,heavy = [p_neutral/(k_B T)] * path_length * heavy_fraction * ground_fraction`.

An inventory/volume calculation separately reproduces each column.
The model supplies no measured ground-state fraction or resolved neutral sightline profile.
The sweep therefore uses declared ground-fraction controls rather than inferred populations.

## Default-reference results

| Sightline | Heavy ground-state column if all heavy neutrals occupy the ground state | Peak opacity bounds |
| --- | --- | --- |
| Diameter | 3.2127e20 atoms/m² | 1.4769e5 to 2.2154e5 |
| Axial | 1.0709e21 atoms/m² | 4.9229e5 to 7.3845e5 |

Multiplying the ground-state fraction by 1e-6 multiplies these columns and bounds by 1e-6.
The corresponding lower opacity bounds are then 0.1477 and 0.4923.
Both remain above the declared 0.1 screen.

To satisfy the conservative heavy-doublet bound at default pressure and temperature, the ground-state fractions must be no greater than:

- Diameter: 4.5140e-7.
- Axial: 1.3542e-7.

These are conditional sufficient bounds, not measured state fractions or exact physical transition points.
The full [CSV cases](summary.csv) preserve every control and classification.
The [summary](summary.json) records code, executable, input, and case identities.

## Engineering interpretation

The earlier photon-escape population calculation remains a conditional mathematical model.
A conservative energy ledger cannot make an unsupported photon-escape assumption physically valid.
Before using its radiated power as a device loss, assess neutral state populations, frequency-dependent opacity, and boundary transport.
Reabsorption can change populations and the route by which energy leaves the system.
This study does not calculate that change or an escaping-power correction.

The screen uses public resonance data and the previously verified Rust absorption calculation.
It considers the heavy-isotope doublet with stationary Gaussian profiles.
It omits the light isotope, hyperfine structure, velocity gradients, spatial profiles, and other transitions.
A passing heavy-doublet bound cannot establish optical thinness for every line.

The default gas pressure and temperature are declared controls.
Their thermodynamic and discharge applicability remain separate open requirements.
No measurement or achievable lithium-vapour operating state is claimed.
Keep app admission closed for quantitative radiation-loss results.

## Learning exercise

Predict whether lowering the ground-state fraction by a factor of ten has the same opacity effect as lowering pressure by that factor.
Derive the result under this uniform reference.
Then explain why the same pressure change can also change the discharge and state populations.
Identify the measurements needed before treating the scenario as a real device prediction.
No learner assessment has yet been recorded.

## Reproduction and checks

Run `./node_modules/.bin/tsx scripts/probe-lithium-column.ts` from the repository root.
Run `check_rotor_opacity.py` with the snapshot, compiled opacity executable, and summary path.
The analysis writes a compact JSON summary and the complete CSV case table.
The [prospective protocol](PROTOCOL.md) records the fixed cases, criteria, and claim limits.

Five Python tests pass for column scaling, neutral-pressure accounting, classification boundaries, invalid inputs, and stale source snapshots.
`npm run typecheck` and `npm run typecheck:infrastructure` pass.
`npm run build` and `npm run check:site` pass.
The build retains its existing large-chunk warning.
Whitespace checks pass.

The first CSV export used the default carriage-return line endings and failed the whitespace gate.
The exporter now writes line-feed endings explicitly.
A command-level test checks the emitted bytes, case count, and recorded CSV hash.
