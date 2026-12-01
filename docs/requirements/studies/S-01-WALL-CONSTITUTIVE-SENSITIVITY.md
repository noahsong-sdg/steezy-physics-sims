# S-01: Wall equilibrium-law sensitivity at fixed physical inventories

## Question and execution path

How much does the equilibrium-law choice change the conditional wall/film prediction?
The existing count reference scales inventories by the chosen equilibrium count.
A comparison with independently scaled initial inventories would change the physical problem.
Use one original Antoine count scale for each paired case.
Keep physical gas atoms, film atoms, capture frequency, and elapsed seconds identical between the pair.

Reuse `wall_phase_energy.rs::advance` and the two existing equilibrium laws.
The original model uses Antoine pressure. The candidate treats caloric atomic fugacity as ideal atomic pressure.
That second interpretation is an explicit constitutive assumption, not physical acceptance.
Neither law has admitted molecular composition or measured surface exchange probabilities.

## Campaign and units

Use wall temperatures 500, 574, and 800 K and gas/wall ratios 0.75, 1, and 2.
Use original-scale initial gas 0.1, 1, and 100 and initial film 0 and 1.
Use exchange probabilities 0.01 and 1, scaled durations 1 and 10, and 128, 512, and 2048 steps.
Use both laws for every case. The campaign has 1296 rows.

Let `N0` be the original Antoine equilibrium atom count and `N1` the selected law's count.
Initialize selected-law scaled counts with `G = G0 N0/N1` and `M = M0 N0/N1`.
Report final atoms, directional transferred atoms, crossing energy, and both bath heats in physical units.
Use the same duration in seconds, computed from the unchanged capture frequency.
Do not equate equality of dimensionless initial counts with equality of physical inventories.

## Checks declared before the run

- Atom and phase-energy residuals below 1e-12 of their extensive scales.
- Independent atom-scale and elapsed-time calculations within 1e-12 relative error.
- Independent final inventory errors below 0.005 of initial total physical atoms.
- Independent integrated energy errors below 0.005 of the larger initial phase-energy scale or reference energy magnitude.
- Changes from 512 to 2048 steps below 0.005 on those same scales.
- Exact prior phase-energy and atomic-equilibrium CSV identity after visibility changes.
- Rejection of missing, duplicate, stale-schema, nonfinite, and undeclared-law records.

Use analytic continuous-time wet/dry populations and crossing counts as the independent time solution.
Compute source-law ratios from independent Python thermodynamic expressions.
Do not choose a physical acceptance threshold after seeing the sensitivity.
Report changed film-depletion decisions and signed wall-heat differences as diagnostics.
Keep model discrepancy separate from numerical error.
Do not connect this campaign to the app.
