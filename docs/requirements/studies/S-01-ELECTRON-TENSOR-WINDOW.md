# S-01: Conditional electron conductivity tensor over a supplied energy window

## Root cause and scope

The app prescribes scalar conductivity in its radial resistive-power formula.
Rotation in the fixed-temperature transport path does not depend on that conductivity.
The separate electron-energy pilot prescribes heating rather than calculating electrical delivery.
Neither path establishes magnetized discharge conductivity.
Do not replace the scalar input with this partial reference.

Assume a homogeneous, prescribed Maxwellian electron population and stationary heavy neutral targets.
Use linear response to the electric field in the neutral rest frame, Eprime = E + u_neutral cross B.
Retain elastic momentum-transfer scattering only.
Exclude electron–electron and electron–ion operators, inelastic scattering, sheaths, spatial gradients, and energy balance.
This is a bounded response calculation, not a solved discharge or electron distribution.

## Derivation

Let nu(E) = neutral_density times momentum_transfer_cross_section(E) times sqrt(2 e E / electron_mass).
E and electron temperature T use eV.
The normalized Maxwellian energy density is F(E) = 2 sqrt(E) exp(-E/T)/(sqrt(pi) T^1.5).
Let omega = e B/electron_mass, with B >= 0 along the positive z axis.
The first angular harmonic satisfies a momentum-relaxation equation with magnetic rotation.
Write the first-order perturbation as f1 = f0 v dot a(E).
The magnetic force does not differentiate the isotropic energy dependence along a gyro-orbit.
The vector equation becomes (nu I - omega z_cross) a = -e Eprime/T_J, where T_J = e T.
Integrate J = -ne e integral v f1 d cubed v.
The angular average of vi vj is v squared times delta_ij/3.
Use v squared = 2 e E/electron_mass to obtain the energy integrals below.
The resulting conductivity per electron density is:

- Parallel: 2 e squared/(3 electron_mass T) times integral E F(E)/nu(E) dE.
- Perpendicular dissipative: the same prefactor times integral E F(E) nu(E)/(nu(E) squared + omega squared) dE.
- Hall magnitude: the same prefactor times integral E F(E) omega/(nu(E) squared + omega squared) dE.

The cancellation of energy-unit conversion follows from using eV for both E and T.
Per-electron conductivity has units S m squared. Multiply by electron number density for S/m.
For positive B, Jx = sigmaP Exprime - sigmaH Eyprime and Jy = sigmaH Exprime + sigmaP Eyprime.
Jz = sigmaParallel Ezprime.
Hall current contributes zero to J dot Eprime.
The laboratory power identity is J dot E = J dot Eprime + u_neutral dot (J cross B).
Do not count mechanical power as resistive heat.

With constant nu and full energy coverage, recover the Drude tensor.
If Eyprime=0, radial response uses sigmaP.
If Jy=0, the required Hall field instead gives effective radial conductivity (sigmaP squared + sigmaH squared)/sigmaP.
These are different boundary conditions, not alternative universal scalar formulas.
A device calculation must determine the applicable current and potential constraints.

## Data and campaign

Use the retained CCC lithium ground-state momentum-transfer table, not the elastic integral table.
Keep raw data and data-dependent numerical outputs outside the repository.
Its supplied energy range is 0.05 to 15 eV.
Integrate only over that window. Do not interpolate outside it, extrapolate, or assign zero cross sections elsewhere.
The result is a window contribution within the conditional response model, not total conductivity.
Missing positive contributions cannot be bounded from a particle-tail fraction alone.

Use temperatures 0.5, 1, 2, 5, 10, 20 eV and B = 0, 0.05, 0.5 T.
Set neutral density to 10 Pa/(kB times 500 K).
Use both linear and log-log interpolation as declared numerical choices, not a measured uncertainty distribution.
Use 128, 256, and 512 Simpson intervals per native table interval.
There are 108 rows.

## Criteria

Compare each finest coefficient with independent adaptive quadrature using independently implemented interpolation.
Require relative error below 1e-6 for positive coefficients; require exact zero Hall response at B=0.
Require finest refinement differences below 1e-6 relative, with decreasing errors and a 1e-10 numerical-indifference allowance.
Require parallel response to be independent of B and perpendicular response not to exceed it.
Test constant-nu recovery against the analytic finite-window Maxwellian energy moment.
Test Hall zero work, current constraints, and the neutral-frame power identity.
Reject stale schemas, duplicate or nonfinite data, unordered energies, and out-of-window interpolation.
Record exact source/data identities and retain failures without changing budgets.
No resulting coefficient is admitted to the app by this study.

## Source

[CCC atomic database](https://atom.curtin.edu.au/ccc-db/index.html), lithium ground state, separate momentum-transfer channel.
The existing acquisition record retains query identities and source references.
The tensor formula follows from the stated linear momentum-response equation; the independent constant-nu test checks its normalization and signs.
