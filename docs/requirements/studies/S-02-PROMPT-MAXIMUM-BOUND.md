# Prompt heat maximum-principle check

Declare before execution on 30 November 2026.
Use the retained five-standard-error prompt power field, including its explicit secondary-power overcount.
Treat this field as piecewise uniform power density in each transport bin.
Keep source history, phase heat capacities, and the consistent interface model unchanged.

For a passive linear solid and upwind coolant operator, a spatially uniform temperature increment bounds the response if its derivative bounds every local heating rate.
Set alpha = max over source bins of power divided by bin heat capacity.
Set B(t) = alpha times the integral of the nonnegative source scale through time t.
The increment starts at zero. Passive conduction, contact, and cold inlet transport cannot raise the spatial maximum above B.
The same comparison holds for backward Euler with the retained piecewise constant time forcing.
Conservative volume remapping within a material cannot increase the maximum power/heat-capacity ratio.

Calculate this conditional bound for both backings.
Check remapped ratios on both strict meshes.
Compare a small passive-system solve with the bound independently.
After the strict campaign finishes, combine its numerical intervals with this bound before testing whether the backing ranges overlap.
Do not replace the earlier sharper nuclear response results.
Do not interpret five standard errors as a proved physical confidence bound.
This check excludes delayed activation, source feedback, and variable material properties.
