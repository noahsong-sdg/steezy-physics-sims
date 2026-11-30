# Coupled multilevel spatial-refinement protocol

Declared before mesh extension or these calculations, 30 November 2026.

Start only after complete baseline and coupled quadrature evidence is verified.
For each of the sixteen requested cases, solve 16 and 32 logarithmic physical
cells at angular/frequency orders 64/128. Keep the eight-cell solution as the
coarsest control. The same logarithmic map makes these grids nested. Split each
accepted coarse-cell population into its two children as the next initial state.
This preserves each level's volume inventory before the next solve. Convert the
split populations to the same log-gap coordinates. Do not initialize from an
unqualified solve or reference fit. If the 16-cell solve fails, retain it and
mark the case unresolved; do not silently change starts to obtain a 32-cell row.

Keep all rates, boundary conditions, Newton settings, positivity, residual,
normalization, bound-distance, and energy criteria unchanged. Extend only the
separate three-level program to explicit 8/16/32-cell inputs. Preserve its old
five-value header and optional sixteen log-gap values as eight-cell inputs.
Require all 108 original eight-cell outputs to remain byte-identical with the
extended program. Do not change the existing two-level executable or solver.

For spatial acceptance compare 16 against 32 cells. Require absolute changes
in each of the three volume-mean populations <=1e-4, conservative coarse/fine
volume-weighted L1 population difference <=1e-4 for each level, and relative
total escaped-power change <=1e-3. Record 8-to-16 changes separately; do not
substitute them for the final refinement. No extrapolation substitutes for a
failed criterion.

At 32 cells independently re-solve with 128/128 and 64/256 from the accepted
32-cell state. Require cell-population changes <=1e-6 and escaped-power changes
<=1e-5 relative to 64/128, with the existing native residual/energy qualification
on every solve. Failed quadrature leaves that spatial case unqualified.

Retain each input, output, timing, initialization identity, and rejected case.
Run native calls sequentially. Record peak RSS and duration. Verify the complete
manifest and current source identities before declaring results. A passing study
qualifies this synthetic 16-to-32 refinement budget only; physical validation,
real atomic rates, cylindrical geometry, charge/energy closure, and app admission
remain open. If the criterion fails, retain the failure and assess further
refinement and solver cost without changing the acceptance budget.
