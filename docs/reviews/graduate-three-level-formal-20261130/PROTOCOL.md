# Native three-level formal-transfer comparison

Declared before implementation and calculations, 30 November 2026.

The independent three-level reference now solves all sixteen requested cases.
Before a native population solve, isolate the transfer calculation at those fixed
populations. Compare all three lines in all sixteen cases (48 lines).
Use each retained eight-cell opacity depth and source vector unchanged.
Reuse the existing Rust angular sweep; expose only its crate-local operator entry.
The separate reference uses analytic exponential-integral kernels, not that sweep.

Run angular/frequency orders 32/128, 16/128, and 32/64 for every line.
For each call require maximum cell-intensity absolute error divided by maximum
line source <=1e-6, and each boundary-flux relative error <=1e-6 against the
retained analytic reference. Require the same budgets between each lower-order
result and 32/128. Retain every input, output, and result, including failures.
No fitting or population update is allowed in this phase.

Verify the existing two-level executable output remains byte-identical at all
twenty retained fine-grid settings after changing only entry-point visibility.
Retain source, executable, input-reference, and raw-output hashes.
This comparison cannot establish native population balance, coupled convergence,
spatial convergence, physical validation, or app admission. A native nonlinear
solve and its independent comparisons remain required next.
