# Absolute population rate conversion

Date: 30 November 2026. Status: six synthetic cases pass.

The study follows the prospective [absolute-rate protocol](ABSOLUTE-RATE-PROTOCOL.md).
The existing Rust calculation remains unchanged.
An independent cross-section integral checks its exported absolute rate scale.
This removes the common-prefactor blind spot in the earlier equilibrium comparison.

All six cases pass the unchanged criteria.
The largest quadrature-versus-analytic relative difference is 2.0553e-16.
The largest Rust-versus-integral relative difference is 1.5316e-05.
The rounded Rust coefficient differs from the fundamental-constant value by 1.5316e-05.
This is approximately 15 parts per million, within the declared 5e-5 limit.

The missing volume conversion, changed energy unit, and exchanged weight controls all fail their original comparison criteria.
These failures show that the checks detect those conversion errors.
The [machine record](absolute-rate-summary.json) preserves synthetic inputs, output scales, constants, versions, and code identities.
No restricted lithium values enter this study.

## Numerical correction

The first quadrature attempt could not resolve the changed-energy control.
A fixed absolute integration tolerance dominated its very small positive integral.
In simple terms, the requested absolute accuracy was too loose for that value.
The quadrature now uses relative tolerance with zero absolute tolerance.
This preserves the criterion across small and large rates without an arbitrary scale floor.
A regression test checks the previously unresolved case.
A second test checks collision-strength and statistical-weight scaling.

## Claim limits

The [CHIANTI guide](https://www.chiantidatabase.org/cug.html), Section 6.1, gives the Maxwellian effective-strength rate convention.
The direct integral uses a constant synthetic collision strength and nonrelativistic electron speeds.
It verifies conversion and scale for those declared cross sections.
It does not validate real lithium collision strengths or a real electron distribution.
It does not establish physical relaxation times, discharge closure, or device performance.
The next physical step requires independently checked collision data and explicit radiation and open-inventory assumptions.
App admission remains closed.

## Verification

`python -m unittest discover -s scientific/electron-applicability -p 'test*population*.py'` passes eight tests.
The six-case native campaign passes all rate comparisons and three failure controls.
`npm run typecheck` and `npm run typecheck:infrastructure` pass.
`npm run build` and `npm run check:site` pass.
The build retains its existing large-chunk warning.
Whitespace checks pass.
