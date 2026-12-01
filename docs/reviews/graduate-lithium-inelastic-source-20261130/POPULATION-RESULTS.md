# Closed lithium population check

Date: 30 November 2026. Status: numerical checks pass; physical admission remains open.

## Scope and result

The calculation follows the prospective [protocol](DETAILED-BALANCE-PROTOCOL.md).
It uses nine neutral levels and 36 excitation pairs at five native temperature nodes within the declared interval.
No source interpolation or extrapolation occurs.
The source identity matches the protocol SHA-256.
The loader checks LS weights through two equivalent state definitions.
Level energies use inverse centimetres; temperatures use kelvins.

Rust solves the normalized population generator.
An independent SciPy assembly uses directed edges and a separate linear solver.
Both solutions agree with the analytic Boltzmann distribution within the unchanged criteria.

| Aggregate check | Largest error |
| --- | --- |
| Rust versus SciPy population | 1.67e-16 |
| Rust versus Boltzmann population | 3.20e-16 |
| Total population | 2.23e-16 |
| Relative pair-flux balance | 4.63e-15 |
| Normalized column sum | 1.39e-16 |
| Normalized stationary residual | 5.56e-17 |

All populations are positive.
Raw inputs and populated outputs remain outside Git in the private data directory.
The public report contains aggregate errors only.

## Interpretation and limits

The control omits radiation, ionization, transport, and photon absorption.
It assumes a maintained Maxwellian electron bath and fixed neutral inventory.
Detailed balance is imposed during rate conversion.
Agreement therefore does not independently validate the collision strengths.

Both implementations use the conventional rounded coefficient 8.629e-12 in SI rate units.
A common coefficient cancels during normalization.
This equilibrium check cannot validate its absolute value or physical relaxation times.
An absolute-rate reference is still required before transient physical use.
No data or results enter the app.

The source manual defines the state and effective-collision-strength conventions:
[official ADF04 manual](https://open.adas.ac.uk/man/appxa-04.pdf), pages 5–7.
The [source inventory](../graduate-lithium-adas-20261130/README.md) records the personal-use restrictions.

## Reproduction and controls

Compile `scientific/electron-applicability/lithium_populations.rs` with `rustc --edition=2021 -O`.
Run `check_lithium_populations.py` with the retained source, executable, and a private output directory.
The runner exits unsuccessfully if any declared numerical criterion fails.

Three Rust tests cover analytic equilibria and invalid inputs.
Six Python tests cover equilibrium, changed weights, altered units, transposed states, a transposed generator, and stale source identity.
The changed-input controls fail against the unchanged physical-state reference.
They do not establish experimental agreement.

The initial report export failed because a comparison returned a NumPy boolean.
The runner now converts the acceptance result to a Python boolean before JSON export.
This conversion preserves the criterion and does not alter the numerical calculation.

Final checks pass: three Rust tests, six Python tests, both TypeScript checks, the build, site checks, and whitespace checks.
The build retains its existing large-chunk warning.
