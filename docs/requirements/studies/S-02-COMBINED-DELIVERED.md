# Combined prompt heating for the delivered target

Declare this protocol before new transport calls on 30 November 2026.
Use the retained delivered-source inputs and both backing compositions.
Export the actual delivered current, footprint, film column, film thickness, and energy-depth neutron source.
Use the existing declared assembly geometry: 0.07 m target radius, holder, homogenized coolant, vessel, shield, and electrodes.
This geometry is a scenario, not measured hardware or reconstructed CAD.
Keep isotropic mean-energy source bins, cold nuclear data, and local electron deposition visible as approximations.
Do not reuse a map from the old 0.01 m² beam.

Enable photon transport. Use neutron heating, not heating-local, for neutron kerma.
Use track-length neutron heating and separate photon/electron/positron collision heating.
Add radial/depth target tallies and a target-integrated non-neutron tally.
Count primary beam/alpha heat and transported heat once each.
Keep the primary-source balance separate from the thermal balance; secondary nuclear Q prevents a naive escape subtraction.

Use 20 batches, one native thread, independent seeds 101 and 202.
Coarse transport uses two equal-area illuminated rings plus the outer target ring, eight cells per layer, and 20000 particles/batch.
Fine transport uses four illuminated rings plus the outer ring, sixteen cells per layer, and 40000 particles/batch.
Compare seed totals within five summed standard errors and coarse/fine totals within five summed standard errors.
Check nonnegative finite heat and conservative radial/depth mapping independently.
Do not accept empty secondary film bins as converged zeros.

For a conservative temperature screen, add neutron mean plus five standard errors in each bin.
Add the target-integrated non-neutron mean plus five summed standard errors to every source bin.
This deliberately overcounts energy. It is a temperature sensitivity envelope, not a physical heat ledger or certified confidence interval.
It tests piecewise-uniform bin deposition, not arbitrary sub-bin localization.

Reuse the existing linear target/coolant solver with an explicit two-dimensional additional power field.
Require its Rust and independent reference paths to agree on small regression cases.
Check its total-energy ledger against independently integrated added power.
Preserve radiation-off behavior exactly when the new input is absent.
Use the retained three joint thermal levels. Compare all common retained times.
Require final nuclear-increment history differences below 0.005 K, and added-source energy errors below 1e-8 max(1 J, input energy).
The charged-only fine histories remain the baseline. Positivity bounds the combined peak increase by the maximum added-temperature field.
Do not identify a combined peak with the sum of two unrelated spatial maxima.
Source drift must remain below 1e-6 before using a frozen prompt response through the exposure.
Keep activation heat, thermal transport feedback, physical benchmark agreement, and app integration open.

## Tally-domain correction before the fresh campaign

The first mesh-only neutron tally has three nonfinite first-film-bin means. Preserve its statepoint and logs.
A same-history diagnostic retains that tally and adds target-cell-restricted mesh and cell-integrated track-length tallies.
The restricted mesh is finite and agrees with the target integral to rounding. The unrestricted tally remains nonfinite.
Restrict target heat tallies to the film and backing cells. These are the actual deposition domain.
This restricts scoring to the intended material domain without replacing scores or changing transport physics.
Use a fresh `transport-v2` directory. Require mesh and independent target integrals to agree in every run.
Keep the precise native arithmetic cause open; do not infer a general cylindrical-mesh defect from this test.
