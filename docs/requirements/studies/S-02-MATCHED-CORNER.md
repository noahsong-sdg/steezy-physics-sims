# Two-backing combined uncertainty corner

Declare on 1 December 2026 before execution.
The existing film-capacity and contact/coolant campaigns vary different input sets.
Their separate passes do not test their intersection.
Use both copper and stainless steel 316 with the retained delivered beam and source times.
Set film capacity to 50000 J/(m³ K), contact resistance to 1e-4 m² K/W, coolant flow to 0.075 kg/s,
and backing conductivity to 0.8 times its retained value.

These are declared sensitivity assumptions, not measured material uncertainty or hardware conditions.
Keep the source column, thickness, composition, stopping, and deposition model unchanged.
Use the existing interface repartition to preserve source power when thermal resistances change.
This does not establish a self-consistent deposited-film material law.

Add the retained nonnegative prompt nuclear envelope to the primary source in the same thermal solve.
Keep the envelope's duplicated secondary budget visible.
Its power is conservative localization forcing, not predicted physical deposited power.
Do not present the resulting peak as a measured temperature or a statistical upper confidence limit.
Validate retained source and transport identities before use.

Use joint radial/coolant/maximum-step levels (64,32,0.0015625), (128,64,0.00078125), and (256,128,0.000390625).
Keep depth and source sampling unchanged.
Require decreasing full peak-history differences with the last difference below 0.05 K.
Require identical retained times, nonnegative forcing, and energy residual below 1e-5 max(1 J, deposited energy).
Reconstruct the integrated primary and additional source independently with the solver's left-held source convention.

Report coolant temperature limits and pump energy separately from deposited target heat.
Preserve numerical failures without changing acceptance limits.
No app solver integration is allowed.
A conditional temperature comparison cannot establish stress, fatigue, boiling, activation completeness, or film survival.
