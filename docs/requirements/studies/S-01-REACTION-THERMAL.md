# S-01: Coupled reaction and heavy-particle thermal reference

## Question and model

Test the numerical coupling of the existing closed-volume chemistry and finite-window electron–neutral exchange models.
This is a conditional comparison, not an admitted physical discharge model.
Use the existing total lithium density and quasineutral electron density.
Let m be mean charge and P be ground-state ionization energy per nucleus.
Track electron-plus-potential energy Ue = 1.5 m Te + P.
Track heavy-particle thermal energy Uh = 1.5 Th per nucleus.
All lithium charge states share Th by assumption; this does not solve their mutual relaxation.

Use dUe/dt = H - R - Q and dUh/dt = Q.
Use Q = ne f0 K(Te,Th), in eV per nucleus per second.
Here f0 is neutral fraction; K is the retained finite-window Maxwellian elastic exchange coefficient.
Ionization changes electron heat capacity through m; it does not change the number of lithium nuclei.
Total energy satisfies d(Ue+Uh)/dt = H - R.
Ground-state potential release remains in Ue; do not add it again as heavy heat.

Use old-state reaction coefficients and elastic power.
Use the conservative implicit charge step and new-population radiation with frozen coefficients.
Update both energy reservoirs with opposite elastic transfers.
Recover both temperatures without clamps or population normalization.
Reject nonpositive temperatures, invalid populations, or atomic-table domain exits.
Retain the existing logarithmic interpolation and restricted data identities.

## Declared campaign

Use initial Te = 1, 5, 20 eV, Th = 0.0430866663 eV, and ion fractions 0.01, 0.1.
Use heating factors 0 and 1 times initial radiation.
Use durations 0.1 and 1 times the existing chemistry pilot's initial energy scale.
Use 512, 1024, and 2048 steps, giving 72 coupled rows.
Use 128 Simpson intervals per elastic cross-section segment.
Also run the 24 finest cases with zero elastic exchange.
Compare those controls with the unchanged chemistry pilot algorithm at identical inputs.
Do not select cases after viewing results.

## Checks and acceptance

Require normalized inventory and combined energy residuals below 1e-10 throughout every run.
Require finite nonnegative fractions and positive temperatures without corrections.
Compare coupled endpoints with independent adaptive integration of all four fractions and both energy reservoirs.
Use independent atomic-table interpolation and 64-node Gauss-Legendre elastic quadrature.
Check that 32-node and 64-node elastic quadrature agree within 1e-8 relative at initial states.
Check two adaptive tolerances; require endpoint changes below 1e-6 on the output scales below.
Require finest relative Te, Th, and ne errors below 0.1% and absolute fraction errors below 1e-4.
Require medium-to-fine changes within those budgets and decreasing differences, allowing 1e-10 numerical indifference.
Require zero-exchange controls to match the existing algorithm within 1e-12 relative or absolute fraction error.
Test opposite elastic-energy signs, zero exchange, changing electron number, and invalid reservoir states with synthetic inputs.
Reject stale schemas, duplicate/missing rows, nonfinite values, and undeclared settings in persisted outputs.
Record timings and peak memory for the Rust campaign separately from audit cost.

## Limits

Effective atomic rates assume eliminated excited populations and Maxwellian electrons.
The elastic table has an incomplete energy range and unresolved angular/data applicability.
Combining these models does not establish their physical compatibility for a device.
Electron–ion thermal exchange, heavy internal-state kinetics, walls, flow, and electrical closure remain omitted.
The common heavy temperature is prescribed as a closure, not verified by this campaign.
Initial 10 Pa at 500 K defines reference density; pressure is not constant during evolution.
Keep restricted inputs and numerical outputs outside Git and the app.
Retain failed criteria without changing budgets after execution.
