# S-01: Current-driven drag heat and temperature

## Question

Does returning bulk drag work to the gas change the delivered-product conclusion?
The existing open thermal model exports all drag work from the gas account.
That is an explicit external-damper model. It does not describe internal friction heating.
Test both interpretations without changing the angular-momentum drag coefficient.

## Equations and fixed assumptions

Let eta be the fraction of drag work returned as gas heat.
The discrete returned energy is eta times the existing positive drag-work ledger.
The external drag-energy export is (1-eta) times that ledger.
Add returned heat to the implicit temperature equation at the same endpoint as drag work.
Subtract it from the external energy export exactly once.
Do not add electromagnetic drive work again as heat.
Do not add the separate prescribed ion-slip power in this study.
Its partition and charge inventory remain unresolved.

Keep the existing neutral species solver, torque mapping, feed, extraction, and constant diffusivity.
Keep initial and feed temperatures at 500 K.
Use the original cold-gas reference inventory to convert normalized energies and rates to SI quantities.
No temperature-dependent collision coefficient or chemistry is admitted by this study.
Temperatures above the existing lithium transport-fit range are model-extrapolation warnings, not engineering predictions.

## Declared cases and criteria

Use residence time 0.5 s, current multipliers 1 and 64, and eta = 0, 0.5, 1.
Use wall conductance 1 W/K for all six combinations.
Add the three multiplier-64 cases at zero wall conductance.
These are assumed cooling limits, not measured conductances.
There are nine cases and 45 runs.
Use the existing five pairs: (32,2048), (64,2048), (128,512), (128,1024), (128,2048).
Require species, momentum, and energy residuals below 1e-10.
Require numerical rotational loss below 1% of drive work.
Require final spatial and time differences below 1% for temperature, rotation, integrated purity, recovery, and average mass throughput.
Keep failed cases without changing criteria.
Do not adopt an unresolved result in the app.

Rebuild the original 30-row thermal campaign and require byte-identical output.
Test zero drag return, full return, invalid fractions, and analytic closed-volume friction conversion.
Independently check the exported/returned drag identity and physical-unit conversion in Python.
This is a shared-transport-kernel study, not independent experimental validation.
Record source and output hashes and preserve failed numerical checks.
