# Prompt nuclear response across joint thermal inputs

Declare before execution on 30 November 2026.
The prior nuclear-temperature screen uses the baseline thermal operator.
It does not bound the joint study after changing contact, conductivity, and coolant flow.
Recompute the added response for all 18 admitted consistent-forcing joint cases at their two retained resolutions.
Retain all eight correlation-domain exclusions separately. Do not assign them combined temperatures.

Reuse the audited delivered-source neutron/photon fields, both fine independent seeds, and their cold-source approximations.
Use the same neutron mean-plus-five-standard-error and target-secondary overcount envelope as the preceding nuclear screen.
It is a piecewise-uniform sensitivity forcing, not a physical energy ledger or a certified confidence interval.
Keep primary charged heat separate. Use the linear thermal operator for each actual joint case.
Set primary power to zero and initial temperature to inlet temperature for the increment solve.
Map power conservatively to the retained radial/depth grid.
Require active-source drift below 1e-6 and an identical beam identity before using the frozen response.

Require full-history increment differences below 0.005 K between the two declared levels.
Require residual and integrated added-energy errors below 1e-8 max(1 J, added energy).
At every source time, bracket the combined peak between the retained primary peak and primary peak plus maximum increment.
Do not identify the upper bracket with an actual combined peak.
Expand the sensitivity intervals by both observed primary and nuclear refinement changes before comparing backings.
These changes are numerical indicators, not rigorous discretization bounds.

Verify all raw transport, source, joint-case, and code identities before calculation and audit them afterward.
Keep activation, finite-range backing stopping, source direction, sub-bin localization, thermal feedback, and physical qualification open.
Do not admit these scenario results into the live app calculation.
