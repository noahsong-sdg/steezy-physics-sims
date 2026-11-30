# S-01: Cooled high-current thermal refinement

The complete 45-row thermal campaign passes all conservation checks.
Three final time comparisons miss the 1% criterion by reporting 1.30–1.39% changes.
They all use current multiplier 64 and assumed wall conductance 1 W/K.
Retain their failed checks.

For drag-return fractions 0, 0.5, and 1, run these cell/time-step pairs:

`(128,8192), (256,4096), (256,8192)`.

Keep the same residence time, physical inputs, and caller temperature tolerance.
Compare 256 cells with 128 cells at 8,192 steps.
Compare 8,192 steps with 4,096 steps at 256 cells.
Keep the original 1% output limits and 1e-10 conservation limits.
Report failures without widening criteria.
Do not use the uncooled, extremely hot scenarios as physical predictions.
These checks do not establish a charge, transport-coefficient, or engineering qualification.
