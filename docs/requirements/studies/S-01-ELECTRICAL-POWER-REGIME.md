# S-01: Electrical power and linear-response regime

## Question

Can the retained finite-window electrical response supply the initial energy demand without a large first angular harmonic?
This is a necessary consistency screen for the conditional response model.
It does not establish a complete electrical closure or an observed electron distribution.

Use the initial states Te = 1, 5, 20 eV and singly ionized fraction 0.01.
Use the existing total nuclear density and Th = 0.0430866663 eV.
The neutral density then equals the original tensor calculation's reference density.
Use retained log-interpolation, 512-interval tensor rows at B = 0, 0.05, 0.5 T.
Do not interpolate the tensor table or rescale its density.
Use parallel and perpendicular fields separately, with no other electric-field component.
For the perpendicular case, the transverse electric field is zero; transverse current is not blocked.
Assume no mean heavy flow, so laboratory and neutral-frame electric fields agree.

## Energy demand

Calculate charge rates, radiation R, and elastic exchange Q at each initial state.
Use the existing atomic coefficients and finite-window elastic exchange.
Let Pdot be ground-state potential-energy change and mdot be mean-charge change per nucleus.
Define H_U = R + Q to hold electron-plus-potential energy instantaneously.
Define H_T = R + Q + Pdot + 1.5 Te mdot to hold electron temperature instantaneously.
These are different conditions when reactions change electron number or potential storage.
Neither condition makes the full state stationary.
Retain signed demand. Negative demand requires cooling and has no real field from positive resistive power alone.

For positive demand H, calculate Eprime = sqrt(H e/(m s)), where s is conductivity per electron density.
Use the parallel coefficient or perpendicular dissipative coefficient for the corresponding field orientation.
The expression uses power per nucleus and mean charge m; do not substitute neutral density for electron density.
Hall current contributes no work against Eprime.
Zero demand gives zero field and zero perturbation.

## Necessary perturbation screen

For speed v at electron energy epsilon, let nu = n0 sigma_MT(epsilon) v and omega = e B/me.
The first-harmonic amplitude relative to the isotropic Maxwellian is:

- Parallel: A = Eprime v/(Te nu).
- Perpendicular: A = Eprime v/(Te sqrt(nu squared + omega squared)).

Te in eV cancels the elementary-charge conversion in the force/thermal-energy ratio.
Maximize A over the supplied 0.05–15 eV window using the declared log-log cross-section interpolation.
Check all nodes and analytic interior stationary points within every segment.
If sigma is proportional to epsilon^p, nu is proportional to epsilon^q with q = p + 0.5.
For perpendicular response, a stationary point requires q > 0.5 and nu squared = omega squared/(2q - 1).
Parallel response has no isolated interior maximum under this interpolation.

When max A > 1, the first-order angular distribution becomes negative for some directions within the supplied window.
This is a failure of that first-order approximation for this conditional calculation.
A smaller amplitude does not establish small-perturbation accuracy, complete energy coverage, or device applicability.
Do not add a fitted smallness threshold.
Do not infer a measured non-Maxwellian distribution from this screen.

## Prospective checks and evidence

There are 36 combinations of temperature, magnetic field, orientation, and energy-demand definition.
Compare demand, field, and maximum amplitude with independent Python calculations.
Use adaptive scalar optimization separately within each cross-section segment, including segment endpoints.
Use independent atomic interpolation and 64-node Gauss-Legendre elastic integration.
Require relative agreement below 1e-6 for positive fields and amplitudes, and exact zero where analytically zero.
Require signed demand agreement within 1e-6 of its sum-of-absolute-terms scale.
Test constant cross sections, zero field, negative demand, and a synthetic interior maximum.
Reject stale, missing, duplicate, nonfinite, or undeclared persisted rows.
Keep restricted numerical inputs and state-dependent results outside Git and the app.
Record native runtime, peak memory, source hashes, and the original response-table identity.
Keep physical and app acceptance open regardless of this necessary screen.
