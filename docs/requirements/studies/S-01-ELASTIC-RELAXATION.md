# S-01: Closed two-temperature elastic relaxation

## Question and balances

Test temperature evolution using the verified finite-window Maxwellian elastic exchange coefficient K.
Keep electron and neutral densities fixed, with no mean drift, radiation, ionization, wall exchange, or applied power.
Let r = ne/n0. Temperatures use eV.
The energy equations are `dTe/dt = -(2/3) n0 K(Te,Tg)` and `dTg/dt = (2/3) ne K(Te,Tg)`.
Their conserved energy per neutral is `1.5(r Te + Tg)`.
The common equilibrium temperature is `(r Te_initial + Tg_initial)/(1+r)`.

Evolve Te with explicit midpoint integration and obtain Tg from the conserved energy.
This algebraic elimination keeps the two energy reservoirs consistent without a separate correction or clamp.
Reject a nonpositive temperature or a step that crosses the common equilibrium.
Report maximum energy residual and maximum equilibrium crossing over all stages.
This tests temperature evolution under maintained Maxwellian distributions, not a kinetic derivation of that assumption.

## Declared campaign

Use initial Te = 0.5, 2, 10 eV and initial Tg = 0.0430866663 eV.
Use r = 0.01, 0.1, 1; set n0 = 10/(kB 500) m^-3.
This density is a prescribed normalization; it is not a measured lithium discharge state.
Set the time scale to `(Te_initial-Tg_initial)/((2/3) n0 (1+r) K_initial)`.
Use final durations 0.1, 1, and 5 times this scale.
Use 128, 256, 512 time steps and 128 Simpson intervals per cross-section segment.
There are 81 result rows.
Use logarithmic cross-section interpolation only, as one declared conditional model.

## Acceptance and independent reference

Require maximum normalized energy residual below 1e-12 and no equilibrium crossing.
Require fine-grid temperatures to agree with independent adaptive time integration within 0.002 of the initial temperature difference.
Require medium-to-fine changes within the same budget, with decreasing time-refinement differences.
Allow a 1e-10 normalized roundoff allowance for refinement ordering.
Use independent Gauss-Legendre cross-section integration with 32 and 64 nodes per segment.
Require those references to agree within 1e-8 relative over 50 log-spaced temperatures spanning the trajectory range.
Require two adaptive time-solver tolerance settings to agree within 1e-7 of the initial temperature difference.
Test the explicit midpoint method against a constant-rate analytic temperature exponential.
Reject stale, incomplete, duplicate, nonfinite, or undeclared persisted rows.
Preserve failures without widening criteria.

Keep source-dependent results in the existing restricted data directory.
The missing cross-section range, angular convention, finite-temperature data applicability, and Maxwellian assumptions remain unresolved.
No discharge or app admission follows from this closed elastic study.
