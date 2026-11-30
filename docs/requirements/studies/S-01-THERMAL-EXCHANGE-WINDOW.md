# S-01: Finite-temperature elastic exchange within the supplied window

## Model and derivation

Assume two independent, isotropic Maxwellian species with zero mean velocity.
Use electron mass m and lithium-7 mass M; express both temperatures in eV.
Let g = ve - vn and V = (m ve + M vn)/(m+M).
The conditional mean is `mean(V | g) = e(Te-Tg) g / ((m+M) s2)`, where `s2 = e(Te/m+Tg/M)`.
For reduced mass mu, elastic electron energy change is `mu V dot (gprime-g)`.
Angular averaging gives electron loss proportional to `mu mean(V|g) dot g sigma_mt(g)`.
These relations follow from independent Gaussian velocities and conservative elastic recoil.

Define `Tr = Te + (m/M) Tg` and `E = m g2/(2e)`.
The relative-speed distribution becomes the Maxwellian energy distribution with temperature Tr in this energy variable.
The electron energy-loss coefficient is

`K = [2 m M/(m+M)2] [(Te-Tg)/Tr] integral E sigma_mt(E) sqrt(2eE/m) f_Tr(E) dE`.

Its units are eV m3/s; electron loss power density is `e ne n0 K`.
The heavy species gains exactly this power in the closed elastic model.
Negative K means electron heating; equal temperatures give exactly zero net transfer.
The collision integral uses center-of-mass momentum-transfer angles.
The data energy coordinate remains stationary-target incident energy, not reduced-mass collision energy.

[Banks (1966), Section II](https://ntrs.nasa.gov/api/citations/19660020172/downloads/19660020172.pdf) derives arbitrary-mass Maxwellian energy exchange with center-of-mass momentum-transfer cross sections.
This relation assumes distributions remain Maxwellian; it does not demonstrate their relaxation or stability.
The CCC angular convention has not been independently qualified for finite recoil.
Its electron–heavy-particle use therefore retains that data/convention approximation.
Do not claim exact finite-mass physical accuracy from the algebraic prefactor.

## Scope and declared checks

Reuse the verified table interpolation and cold-target quadrature.
Multiply the original leading-order cooling coefficient by `(Te-Tg)/Tr/(1+m/M)2`, evaluated at Tr.
Keep the original cold-target entry point and output unchanged.
Do not extrapolate cross sections or renormalize truncated distributions.

Use Te = 0.5, 1, 2, 5, 10, 20 eV.
Use Tg = 0, 0.0430866663, 0.5, 2, 20 eV as mathematical test states.
The 20 eV neutral temperature is a stress case, not an admitted neutral-lithium operating state.
Use both interpolation modes and 128, 256, 512 Simpson intervals per segment: 180 rows.
Require finest-grid independent relative agreement and medium-to-fine differences below 1e-6 for nonzero exchange.
Require equal-temperature exchange to be exactly zero and all other signs to follow Te-Tg.
Verify the constant momentum-transfer-frequency limit through an independent incomplete-gamma moment.
Use the same 1e-6 relative comparison budget for that control.
Reject malformed, incomplete, duplicate, nonfinite, and undeclared persisted outputs.
Retain failures without changing the budgets.

Keep restricted results beside their source data.
Complete energy coverage, inelastic channels, electron distributions, drift heating, and discharge coupling remain open.
