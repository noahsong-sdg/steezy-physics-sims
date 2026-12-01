# Joint target operating sensitivity

Declare before execution on 30 November 2026.
Reuse the retained delivered beam, history, footprint, and separate backing properties.
Vary interface resistance between 0 and 1e-4 m² K/W, coolant mass flow between 0.05 and 0.1 kg/s,
and backing conductivity between 0.8 and 1.2 times its retained value.
Run all eight joint corners for each backing. Add the unchanged baseline for each backing.
These ranges are assumed sensitivities, not measured uncertainty or operating allowables.
Keep primary charged deposition and fixed composition unchanged.
The preceding prompt nuclear screen remains separate; it is not a bound for the changed thermal operators.

Use the retained source depth grid and source times.
Compare radial cells 32 and 64, coolant cells 16 and 32, and maximum steps 0.003125 and 0.0015625 s jointly.
Require final peak-history differences below 2 K for this exploratory screen.
This criterion supports comparisons of tens of kelvin, not the inherited 0.05 K final acceptance claim.
Require thermal energy residual below 1e-5 max(1 J, deposited energy).
Retain any numerical failures without selecting only favorable corners.
If any comparison fails, refine every affected case at 128 radial/64 coolant cells and 0.00078125 s before interpretation.
Require the last full-history difference below 2 K at that extension.
Do not use a coarse result to assert material ranking when numerical intervals overlap.

Use constant properties and the existing single-phase coolant relation only within its declared limits.
Report coolant limit flags and preserve temperature results as mathematical sensitivities when those limits fail.
Do not infer boiling margin, film survival, structural life, or measured device performance.
Keep feedback, film transport, and source uncertainty visible in the report and assessment.

## Correlation-domain result and declared extension

The first 0.05 kg/s case fails the existing coolant-domain guard after the baseline completes.
Its Reynolds number is about 7153, inside the excluded transition range.
Preserve that attempt and record all eight affected joint cases as excluded, not zero-temperature or failed numerical solves.
Before restarting, add 0.075 kg/s as a separately declared flow level with Reynolds number about 10730.
This extension retains the original rejected range instead of changing the correlation to admit it.
The revised campaign has 26 input cases: 18 admitted thermal cases and eight excluded cases.
Use the same numerical criteria for the extension. Report exclusion separately from numerical success.

## Interface-source consistency follow-up

The completed fixed-deposition campaign passes its numerical screen, but its contact sensitivity fixes a coefficient-dependent source split.
The app's `depthBeam` puts zero-range backing-side interface heat into neighboring cells using half-cell thermal resistances.
Preserve the completed campaign separately as a fixed-forcing diagnostic.
Before repeating, declare the same inputs and numerical budgets with a consistent interface-source partition.
Recover total interface power from the original backing-side fraction.
Retain distributed film stopping and repartition only the interface contribution with the changed contact and conductivity.
Require unchanged total source power and nonnegative cell powers.
Reject sources with distributed backing power; this reconstruction applies only to the declared zero-range interface source.
Check the partition against the app's existing `splitInterfaceHeat` formula and a limiting-case unit test.
This follow-up does not resolve finite-range stopping in the backing or source/material feedback.
