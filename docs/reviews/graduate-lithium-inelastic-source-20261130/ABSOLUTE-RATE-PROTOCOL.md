# Absolute rate conversion protocol

Date: 30 November 2026. Status: declared before the acceptance calculation.

## Question

Does the Rust population rate scale match a direct Maxwellian cross-section integral?
Use synthetic constant collision strengths; do not use restricted source values.
This checks the conversion convention and SI units, not lithium collision physics.

The [CHIANTI guide](https://www.chiantidatabase.org/cug.html) defines Maxwellian excitation coefficients through effective collision strengths.
For constant collision strength, the effective collision strength equals that constant.
Use the nonrelativistic collision-strength cross section:

`σ(E) = π a₀² Ry Ω / (g E)` above the transition threshold.

Here `Ry` is the Rydberg energy in joules, and `g` is the incident state weight.
Average `σ(E) v(E)` over the normalized Maxwellian energy distribution.
Use SciPy quadrature rather than the effective-strength rate formula for this independent calculation.
Use CODATA constants supplied by the recorded SciPy version.

## Fixed cases and criteria

Use two states with weights 2 and 6 and energy separation 10000 inverse centimetres.
Use constant collision strengths 1 and 3.
Use temperatures 3000, 10000, and 100000 K.
All six cases must pass.

1. Compare direct upward and downward integrals with the fundamental-constant analytic expression.
2. Require relative differences no greater than 1e-10 for those comparisons.
3. Compare the largest outward integral with the absolute scale exported by Rust.
4. Require relative differences no greater than 5e-5 for the Rust comparison.

The Rust coefficient is rounded to 8.629e-12 in SI units.
The Rust threshold permits that published coefficient rounding; it does not permit a centimetre-to-metre conversion error.
Record the constant-derived coefficient and the rounding difference separately.
Keep existing Rust and equilibrium evidence unchanged.

## Failure controls and claim limits

Check that an omitted cm³-to-m³ conversion fails the declared scale criterion.
Check that a changed energy unit fails the upward-rate comparison.
Check that an exchanged statistical weight fails the downward-rate comparison.

A passing result verifies absolute rate conversion for these synthetic cross sections.
It does not establish real lithium cross sections, relaxation times, radiation balance, or a valid electron distribution.
Do not connect the result to the app.
