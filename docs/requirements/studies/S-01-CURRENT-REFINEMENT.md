# S-01: Current-driven energy-candidate refinement

The first current campaign completes 100 runs and retains 11 failed final comparisons.
Only the two no-wall cases at 64 times reference current pass the necessary birth-energy test.
Both fail the declared time-refinement criterion.
Refine those two cases because their numerical limits affect the answer to the current-drive question.
Do not relabel the initial comparisons as passed.

Keep all physical inputs and criteria from [the original protocol](S-01-CURRENT-DRIVE.md).
For each residence time, run these cell/time-step pairs:

`(128,4096), (128,8192), (128,16384), (256,16384), (512,8192), (512,16384)`.

Compare the final 512-cell, 16,384-step result with 256 cells at the same time step.
Also compare it with 512 cells and 8,192 steps.
Use the original 1% observable criteria, birth-demand allowance, and balance criteria.
Preserve all twelve rows and report each final comparison separately.
Check that the integrated birth and resistive-supply conditions keep their signs.
Report physical assumptions separately from numerical results.
Neither this refinement nor the energy test establishes a working discharge.
