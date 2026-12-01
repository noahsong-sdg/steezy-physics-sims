# S-02: Nuclear response with changed film capacity

Declare this check before the calculation. Keep the previous loose bounds and failed levels.

Run copper and stainless steel 316 with film capacities of 50,000 and 100,000 J/(m³ K).
Use the retained primary source, material properties, coolant, and geometry for each case.
Use two joint levels: 128/64/0.00078125 s and 256/128/0.000390625 s.
These numbers specify radial cells, coolant cells, and maximum time step.

Set the initial temperature to the coolant inlet temperature. Set charged-particle heating to zero.
Apply the existing two-seed prompt envelope through the conservative spatial remap.
Use the retained beam history to scale the source. Require source-rate drift below 1e-6.
Require energy residual and source integral error below 1e-8 times max(1 J, added energy).
Require the full added-maximum-temperature history difference below 0.005 K.
A failed gate stays a failed gate. Do not change its tolerance after the calculation.

The linear thermal operator must match the primary calculation at each level.
Positivity gives a combined maximum bracket: primary maximum to primary maximum plus the largest added response.
This bracket does not require the two temperature maxima to occur at the same location.

The source envelope assigns the whole secondary budget to every bin. It overcounts physical power.
It is a localization sensitivity envelope, not a physical energy account or a proved confidence interval.
The calculation does not validate LiT properties, coolant closure, material life, or experimental performance.
Keep physical qualification and app admission false.
