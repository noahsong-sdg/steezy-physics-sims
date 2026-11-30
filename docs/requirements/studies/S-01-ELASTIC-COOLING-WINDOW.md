# S-01: Electron elastic cooling within the supplied energy window

## Question and model

Calculate the cold-target elastic cooling contribution from the retained lithium momentum-transfer table.
Use an assumed isotropic Maxwellian electron distribution with temperature T in eV.
Use stationary lithium-7 targets, with mass M = 7 atomic mass units.
This is a cold-target, leading-order heavy-mass approximation, not finite-temperature equilibration.
The mass ratio m/M is about 7.84e-5.

Equation 6 of [Ortega et al. (2018)](https://journals.iucr.org/s/issues/2018/03/00/ve5074/index.html) gives the leading-order elastic electron energy loss.
Angular integration with the momentum-transfer cross section gives

`K = (2 m/M) integral E sigma_mt(E) sqrt(2 e E/m) f_T(E) dE`.

K has units eV m3/s; the electron cooling power density is e ne n0 K.
The assumed Maxwellian energy density is `f_T(E) = 2 sqrt(E) exp(-E/T)/(sqrt(pi) T^(3/2))`.
Use only supplied energies; do not renormalize the truncated distribution or extrapolate cross sections.
Cold-target recoil is not a net gas-temperature relaxation law.
Do not substitute this coefficient directly into the closed discharge pilot.

## Numerical campaign and acceptance

Use temperatures 0.5, 1, 2, 5, 10, 20 eV, both linear and logarithmic cross-section interpolation.
Use composite Simpson integration with 128, 256, 512 intervals within each table segment.
Require finest-grid agreement with independent adaptive quadrature below 1e-6 relative.
Require medium-to-fine change below 1e-6 relative.
Check a constant cross section against the incomplete-gamma closed form at 1e-6 relative.
Reject nonpositive or nonfinite inputs, invalid integration counts, and malformed tables.
Reject stale, incomplete, duplicate, nonfinite, or undeclared persisted result cases.
Retain failures without changing the budgets.

Report Maxwellian number and energy fractions inside the window separately from cooling completeness.
Also report the constant-cross-section cooling-weight fraction as a diagnostic.
None of these fractions bounds missing cooling for an unknown energy-dependent cross section.
Preserve source identity and keep data-dependent results in the existing restricted data directory.
