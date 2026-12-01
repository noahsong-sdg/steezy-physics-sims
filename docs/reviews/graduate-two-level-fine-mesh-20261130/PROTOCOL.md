# Fine surface-mesh protocol

Date: 30 November 2026. Declared before extending the cell limit or running the fine study.

## Question

Do the seven unresolved surface-mesh cases meet the existing spatial criteria at finer resolution?
The previous study establishes a resolution failure, not an incorrect formal transfer solution.
Keep the fourth-power mesh and cell-constant source approximation unchanged.

## Scope

Select the seven failed rows from the committed prior case table.
Run 256, 512, and 1024 surface cells with angular order 32 and frequency order 128.
Use the 512-to-1024 change for acceptance, while retaining the full sequence.
Retain absolute mean-population change <=1e-4 and relative escaped-flux change <=1e-3.
Require source residual/B <=1e-9 and relative escaped/collision energy error <=1e-7 at every level.
Repeat the prior 256-cell outputs byte-for-byte with the extended executable.
At 1024 cells compare angular order 16 against 32 at frequency order 128, and frequency order 64 against 128 at angular order 32.
Apply the same population and flux budgets separately to these refinements.
Retain the earlier independent eight-cell comparisons; the equations and operator do not change.

Extend only explicit surface4 inputs to a maximum of 1024 cells.
Keep uniform inputs limited to 256 cells, including the original six-field command.
Test invalid mesh fields and both limits without allocating an out-of-domain matrix.
Run sequentially. Matrix storage scales with squared cell count; do not introduce concurrent native runs.
Record elapsed wall time and child peak resident memory for each call where available, as operational measurements only.
Retain raw outputs and a manifest with hashes, executable/source identities, and the previous table identity.
Keep failed results and unchanged thresholds. No app admission or physical validation follows from numerical acceptance alone.
