# Lithium resonance-rate comparison protocol

Declared before calculation on 30 November 2026.

Compare the local ADF04 excitation rate for Li I 2s to 2p at 8000 K.
Use the retained source identity and existing absolute-rate conversion.
The [Osorio et al. paper](https://arxiv.org/html/1102.1556v3), Table 4, gives two comparison values.
Its own R-matrix result is 3.28e-8 cm³/s.
Its earlier close-coupling result is 3.33e-8 cm³/s.
Convert each value to m³/s with a factor of 1e-6.

The local temperature grid has no 8000 K node.
Use log-temperature/log-strength interpolation between the adjacent nodes as the declared primary method.
Also report linear-temperature/linear-strength and log-temperature/linear-strength results.
Do not extrapolate or select an interpolation method after seeing agreement.
Reject nonfinite or nonpositive inputs and targets outside the source grid.

Use a 5% relative consistency screen against the earlier close-coupling value.
This is a declared diagnostic tolerance, not an established interpolation-error bound or experimental uncertainty.
Report whether the primary result lies within a factor of two of the separate R-matrix value.
This second screen follows the paper's broad method-comparison scale.
Neither screen establishes 5% physical accuracy or complete collision-data admission.

Keep source values, interpolated strengths, and calculated local rates private.
The public result can record source identities, method names, and screen decisions without exporting the restricted rate table.
Check interpolation at exact nodes and a synthetic power law before the physical comparison.
Check rejection of out-of-range, nonpositive, and nonfinite inputs.
Retain failed decisions and all three interpolation results locally.

The earlier close-coupling comparison shares provenance with the ADF04 source.
It checks consistency, not independent physical validation.
The separate R-matrix excitation calculation supplies a method comparison for this transition only.
It is not an experiment or an independent ionization calculation.
Keep non-Maxwellian kinetics, discharge closure, and app admission open.
