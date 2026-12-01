# Lithium resonance absorption screen

Date: 30 November 2026. Status: declared numerical and source-consistency checks pass.

## Purpose and result

The previous population study assumes that all emitted photons escape.
A correct energy ledger does not establish that assumption.
A neutral atom can absorb a resonance photon before that photon leaves the device.
The new Rust calculation supplies a column-density screen for this missing assessment.
It does not replace radiation transport or alter the population model.

All six component-temperature cases pass the [prospective criteria](PROTOCOL.md).
The [machine record](summary.json) contains public source values, native outputs, and comparison errors.
The four changed-input controls detect temperature, mass, weight, and energy-unit changes.
The [source inventory](source-inventory.json) records the checked references and code identities.
The official table was readable through the research reader; direct local acquisition returned HTTP 403.
No raw HTML acquisition is claimed.

## Physical model

The calculation keeps the two resonance components separate.
It converts their energy differences to vacuum wavelengths.
It uses the Einstein relation to obtain oscillator strengths and a normalized Gaussian Doppler profile for absorption.
The integrated cross section has units of square metres times hertz.
The line-centre cross section has units of square metres.

For one component, `τ₀ = N_ground σ₀`.
Here `N_ground` is the ground-state column along one sightline, in atoms per square metre.
It is not the electron density or a volume density.
A column requires a path integral: `N_ground = ∫ n_ground(s) ds`.

At every frequency, each Gaussian component is no larger than its own line-centre value.
The sum of both line-centre values therefore bounds the doublet absorption in this declared model.
The following columns ensure doublet absorption optical depth no greater than 0.1 under those assumptions.

| Kinetic temperature | Conservative ground-state column, atoms/m² |
| --- | --- |
| 300 K | 1.1246e14 |
| 1000 K | 2.0533e14 |
| 3000 K | 3.5564e14 |

These are screening values, not measured operating limits.
Optical depth 0.1 corresponds to about 9.5 percent single-pass attenuation at that frequency.
It does not specify the fraction of total emitted power that escapes a device.
A larger column requires a frequency, geometry, and boundary assessment before using a photon-escape assumption.

## Source comparison

The [NIST line table](https://physics.nist.gov/PhysRefData/Handbook/Tables/lithiumtable3.htm) provides both fine-structure components.
The retained local coefficient differs from their statistical-weight average by 1.626 percent.
The collapsed term-energy difference is 3.668e-6 relative to the weighted NIST reference.
Both pass the unchanged source-consistency budgets.
Restricted coefficient values remain private.

The [NIST bibliography](https://physics.nist.gov/PhysRefData/Handbook/Tables/lithiumtable7.htm) identifies a transition-probability compilation and a separate energy reference.
The underlying independence of the retained local data and that compilation has not been established.
This result is not independent experimental validation.
The source comparison covers one resonance transition, not all 36 collision pairs or all radiation channels.

The [NIST SI relation](https://www.nist.gov/pml/atomic-spectroscopy-compendium-basic-ideas-notation-data-and-formulas/atomic-spectroscopy), equation 19, defines the conversion.
The independent cross-section expression cancels electron charge, mass, and permittivity through that Einstein relation.
Numerical Gaussian integration separately checks profile normalization.

## Learning exercise

Predict how the line-centre optical depth changes when temperature increases fourfold at fixed ground-state column.
Then derive the answer from the Doppler width and normalized line profile.
Explain why a larger electron density alone does not determine this optical depth.
Finally, identify the path length and neutral-population measurement needed to assess one device sightline.
No learner assessment has yet been recorded.

## Limits and next step

The screen uses an idealized mass of seven atomic mass units.
It omits hyperfine and isotope structure, velocity gradients, pressure broadening, and magnetic splitting.
It does not solve stimulated emission, photon redistribution, boundary reflections, or coupled state populations.
The quoted doublet bound applies only to the declared Gaussian model.
It does not establish optical thinness for every line or the real device.

A column screen is the smallest useful addition while device neutral columns remain unknown.
A full radiation calculation would still require those columns, geometry, and boundary inputs.
Keep the photon-escape population results conditional.
App admission remains closed.

## Verification and reproduction

Compile `scientific/electron-applicability/lithium_opacity.rs` with `rustc --edition=2021 -O`.
Run `check_lithium_opacity.py` with the executable, retained source, private directory, and public summary path.
The six-case campaign passes all fixed comparison criteria and four changed-input controls.
`python -m unittest discover -s scientific/electron-applicability -p test_lithium_opacity.py` passes two native tests.
The tests cover Doppler scaling, column inversion, 24 invalid fields, malformed input, and unrepresentable output.
`npm run typecheck` and `npm run typecheck:infrastructure` pass.
`npm run build` and `npm run check:site` pass.
The build retains its existing large-chunk warning.
Whitespace checks pass.
