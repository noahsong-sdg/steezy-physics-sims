# Conditional magnetized electron-response window

## Problem and execution path

The app computes reference radial resistive power from prescribed scalar conductivity.
Its fixed-temperature separation path does not use conductivity to predict rotation.
The separate closed-volume electron pilot prescribes heating and has no electrical boundary-value solve.
Thus numerical agreement in either path cannot establish the discharge conductivity.

A magnetic field distinguishes parallel, perpendicular dissipative, and Hall responses.
One scalar input cannot by itself establish those components or the applicable electrical boundary conditions.
The [declared study](../../requirements/studies/S-01-ELECTRON-TENSOR-WINDOW.md) derives a bounded linear-response tensor from the stated elastic relaxation equation.
This is an offline Rust reference. It changes no app calculation.

## Assumptions and data

The electron population is prescribed Maxwellian, homogeneous, and in linear response to a neutral-frame electric field.
Only neutral elastic momentum-transfer scattering enters this reference.
Electron–electron, electron–ion, inelastic, spatial, sheath, and energy-balance physics remain absent.
The calculation therefore does not resolve the earlier Maxwellian applicability objection.

The retained CCC lithium ground-state momentum-transfer channel supplies the cross section.
The audit verifies the raw-response identity and checks the parsed table against it with the original unit conversion.
The data cover 0.05–15 eV.
The integration uses only that window, with no extrapolation or zero assignment outside it.
The result is a window contribution within the conditional model, not complete physical conductivity.
Particle-tail fractions alone cannot bound the missing conductivity contribution.

Raw tables and data-dependent output remain in `/Users/noahs/Developer/plasma-private-data/ccc-lithium`.
No redistribution-rights conclusion is added by this study.
Linear and log-log interpolation are compared as numerical choices, not probability distributions or measured uncertainty bounds.

## Result and verification

All 108 temperature, field, interpolation, and quadrature rows pass the declared numerical criteria.
Maximum finest relative difference from independent adaptive quadrature is 9.26e-14.
Maximum relative refinement difference is 1.21e-12.
The independent constant-frequency Drude comparison differs by at most 7.19e-13.
These numerical errors do not quantify cross-section error or omitted physics.

Six Rust tests pass.
They cover table domains, interpolation, Drude ratios, density scaling, zero-field identity, Hall zero work, and electrical current constraints.
They also check the laboratory/neutral-frame power identity and invalid numerical inputs.
Four malformed persisted-output controls are rejected.

The first audit exposed a zero-field roundoff discrepancy.
The original kernels calculated 1/nu and nu/(nu squared + omega squared) separately.
At zero field, those expressions are mathematically equal but can round differently.
In simple terms, two calculation routes gave slightly different answers for the same quantity.
The corrected kernel uses inverse nu and the dimensionless ratio omega/nu consistently.
This preserves exact zero-field equality without a numerical tolerance or special fallback.
A varying-frequency zero-field regression now covers the failure.
The original output and failure explanation remain in the private evidence directory.

## Engineering interpretation

Hall current does no work against the neutral-frame electric field.
Dissipative electron response contributes resistive power; laboratory electrical power also includes mechanical transfer.
The derivation keeps those terms separate.
It does not assign all electron power to heavy-gas heat.

The effective radial response also depends on current constraints.
With zero transverse electric field, radial response uses the perpendicular dissipative coefficient.
If transverse current is instead blocked, a Hall field changes the effective radial response.
Neither constraint can be assumed for a device without its geometry and boundary conditions.
Do not insert one tensor coefficient into the app's scalar formula as an unqualified correction.

Next, establish the relevant electric-potential/current boundary conditions and collision operators.
Complete energy coverage, inelastic processes, electron relaxation, and wall/electrode physics remain necessary for a discharge prediction.
Current continuity and electron energy must then be coupled and compared with independent observables.

## Reproduce

```sh
/Users/noahs/.cargo/bin/rustc --edition=2021 --test scientific/electron-applicability/electron_tensor.rs -o /tmp/electron-tensor-tests
/tmp/electron-tensor-tests
/Users/noahs/.cargo/bin/rustc --edition=2021 -O scientific/electron-applicability/electron_tensor.rs -o /tmp/electron-tensor
```

Run the native executable with the retained momentum-transfer CSV path.
Keep its output and `/usr/bin/time -l` measurements beside the private source data.
Then run:

```sh
/Users/noahs/Developer/salamander-env/envs/moose/bin/python scientific/electron-applicability/audit_electron_tensor.py /Users/noahs/Developer/plasma-private-data/ccc-lithium /tmp/electron-tensor
```

The private `electron-tensor-evidence.json` records the source, data, output, executable, and performance identities.
The audit reads `electron-tensor.csv` and `electron-tensor-performance.log` from that directory.

## Sources

- [CCC atomic database](https://atom.curtin.edu.au/ccc-db/index.html).
- [Earlier electron backend and data review](../graduate-electron-backend-20261129/README.md).
- [Earlier prescribed-drive sensitivity](../graduate-drive-closure-20261129/README.md).

## Native cost and repository checks

The local optimized Rust run used 1638400 bytes of peak resident memory and 0.01 seconds of measured elapsed time.
This short calculation does not establish device-solver performance or a language speed comparison.
The six Rust tests and independent tensor audit pass.
`npm run typecheck`, `npm run typecheck:infrastructure`, `npm run build`, and `npm run check:site` pass.
The build retains its existing large-chunk warning.
The staged whitespace check passes.
