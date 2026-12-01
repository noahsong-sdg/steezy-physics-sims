# S-01 end-to-end conditional process account

Declare this protocol before execution on 30 November 2026.
Reuse `coupled.rs` for species transport, angular momentum, and the isothermal energy ledger.
Expose its existing diffusivity as a configuration input. Preserve the default value and previous output.

Use the existing lithium scenario: radius 0.12 m, length 0.8 m, initial pressure 10 Pa, temperature 500 K.
Use atomic fractions 0.0759 and 0.9241 with masses 6 u and 7 u.
Keep physical initial inventory fixed when temperature changes.
Use residence times 0.05, 0.5, and 5 s, each with five residence times of operation.
Start with uniform gas at rest. Feed uniformly, without rotation. Remove gas uniformly.
Assign the inner half-volume removal to product and the remainder to tails.
These are distributed sources and sinks, not resolved flow boundaries.

Record integrated product composition and light recovery against initial plus supplied light atoms.
Also record endpoint composition, endpoint light recovery rate divided by light feed rate, and endpoint throughput.
Do not call the endpoint steady until a separate stationarity check passes.
Convert atom rates to mass rates with each isotope mass, not a common mass.

Map torque to current with B = 0.5 T and inner electrode radius a = 0.3 R.
Assume full torque transfer to neutrals and conductivity 1 S/m.
Calculate current from torque = I B (R²-a²)/2.
Calculate resistance = ln(R/a)/(2 pi length conductivity).
Record mechanical work, resistive heat, signed bath energy, and electrical-account energy per collected light atom.
The electrical account includes mechanical work and resistive heat only.
It excludes ion slip, discharge maintenance, pumps, feed preparation, and heat-management electricity.
The temperature bath supplies or removes the recorded heat. Do not silently assign resistive heat to the gas.

Vary torque, drag, diffusivity, and conductivity independently by factors 0.5 and 2.
Vary gas and feed temperatures together through 400, 500, and 600 K.
Keep all other inputs fixed. These ranges test sensitivity; they are not probability intervals.
Run five distinct resolutions per case: (32,2048), (64,2048), (128,512), (128,1024), (128,2048).
Require species, momentum, and energy residuals below 1e-10.
Require final separate spatial and temporal changes below 1% for product, recovery, rate, work, and bath energy.
Use a 1e-30 absolute denominator floor only for floating-point comparisons of zero-energy controls.
Report numerical dissipation separately, with a 1% drive-work screen.
Check zero drive, equal masses, reversed drive, conductivity scaling, and closed inventory.
Preserve failed checks. Keep physical qualification and app integration false.

Use published argon/xenon rotation and temperature evidence to test mechanisms, not to validate lithium product assay.
Keep measured error, numerical change, assumed-input sensitivity, and model discrepancy separate.
Prioritize further solver work only if it changes this study's product or energy conclusions.
