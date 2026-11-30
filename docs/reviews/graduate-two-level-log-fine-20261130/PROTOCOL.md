# Fine logarithmic slab grid protocol

Date: 30 November 2026. Declared before extending the logarithmic grid limit or running acceptance calculations.

## Question and scope

Do the four failed 256-to-512 logarithmic-grid cases meet the unchanged budgets at finer resolution?
Keep the same equations, fourth-power controls, logarithmic map, and formal cell-constant solution.
Select all four failed rows from the committed logarithmic case table.
Extend only explicit surface-log inputs to a maximum of 2048 cells.
Retain the surface4 maximum of 1024 and the uniform maximum of 256, including old commands.
This is a numerical resource bound, not a new physical domain.

## Comparisons and unchanged criteria

For each selected case run 512,1024,2048 cells with angular/frequency orders 32/128.
Use 1024-to-2048 refinement for the spatial decision.
At 2048 cells compare angular order 16 versus 32 with frequency 128, and frequency order 64 versus 128 with angular 32.
Retain absolute volume-mean upper-population change <=1e-4 and relative escaped-flux change <=1e-3 for every separate refinement.
Require normalized source residual <=1e-9 and relative escaped/collisional energy difference <=1e-7 for every call.
Retain each independent eight-cell comparison from the preceding logarithmic study; the physical and discrete cell equations are unchanged.
Compare all four repeated 512-cell outputs byte-for-byte with that study.
Do not substitute extrapolation for a failed refinement criterion.

## Verification and retention

Test the extended logarithmic size domain and reject oversized or odd grids before matrix allocation.
Keep original uniform and surface4 limits under regression checks.
Use the causal sweep only after retained-output identity is established for that optimization.
Run native cases sequentially and retain per-call elapsed time and peak resident memory.
Record source, mesh, runner, executable, input and raw-output hashes, with a verified manifest after completion.
Keep all prior failed outputs and decisions.
A successful result qualifies numerical resolution for the bounded slab cases only.
It does not establish multilevel transport, cylindrical accuracy, real rate accuracy, physical cooling, or app admission.
