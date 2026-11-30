# Open neutral thermal evolution protocol

## Scope

Declare this protocol before acceptance runs.
The previous open neutral model enforces 500 K through a calculated bath heat.
Replace that constraint with an evolving uniform temperature and explicit external heat exchange.
Retain conservative species transport, distributed feed, uniform removal, rigid rotation, torque, and drag.
This is a neutral reference, not a discharge or resolved thermal-fluid model.

Use the previous geometry, composition, masses, diffusivity, initial inventory, and constant applied torque.
Initial gas, feed, and wall temperatures are 500 K.
Feed has zero rotation. The gas starts at rest.
Let `C0 = 3 k / 2` joules per kelvin per reference inventory.
Use prescribed wall conductance `H = C0/(2 s)`.
Compare heater powers 0 and `C0 × 50 K/s`.
These are scenario inputs, not inferred Joule power or measured wall heat transfer.
Drag exports mechanical heat outside the gas as in the previous reference.
Diffusivity remains prescribed and independent of temperature.

## Equations and method

Let `E = 3 N k T/2 + L²/(2I)`.
Use source and removal energies from the previous open momentum protocol.
Evolve `dE/dt = torque Ω + E_feed_rate - λE - drag I Ω² + P_heater - H(T-T_wall)`.
The particle source carries internal energy, not hydraulic inlet enthalpy.
Keep its distributed-particle-source interpretation explicit.

Solve species, endpoint rotation, and endpoint temperature consistently.
Use the previous implicit momentum update and radial solver at each trial temperature.
The previous isothermal bath result at trial temperature gives a convenient residual:

`Q_iso(T_new) + (3 k N_old/2)(T_new-T_old) - dt[P_heater-H(T_new-T_wall)] = 0`.

This equation follows by subtracting the old thermal energies at the two temperatures.
Require a positive finite temperature root; do not clip temperature or accept an unconverged endpoint.
A missing bracket or failed root is a rejected calculation requiring diagnosis.
The discrete energy ledger includes the unchanged nonnegative backward-Euler mechanical dissipation term.
It must not become physical heating.

## Campaign and criteria

Run residence times 0.05, 0.5, and 5 s for duration 5τ at each heater setting.
For space refinement, use 32, 64, and 128 cells with 2,048 steps.
For time refinement, use 512, 1,024, and 2,048 steps with 128 cells.
Shared endpoints give 30 distinct runs.
Compare final temperature, angular speed, product purity, integrated light recovery, and product rate.

Require normalized species, momentum, and total-energy ledger residuals below 1e-10.
Require separate finest spatial and temporal differences below 1% for the five declared nonzero outputs.
Require independent continuous-time output agreement below 1% at the finest resolution.
Refine the independent integration tolerance and require its output change below 1e-5 relative.
Require finest numerical dissipation below 1% of positive drive work.
Keep the previous isothermal campaign output byte-for-byte unchanged after parameterizing its temperature.

Controls must include uniform no-drive thermal equilibrium, closed no-drive prescribed heating, colder feed, and invalid heat-transfer inputs.
The closed heating control has analytic temperature evolution and no collection.
Record the source and environment identities, results, errors, and rejected cases in `output/graduate-open-thermal-20261129`.
Numerical agreement does not establish actual heat-transfer coefficients, electron power deposition, gas mixing, or product-assay accuracy.
Keep the result outside live app outputs until physical applicability receives review.
