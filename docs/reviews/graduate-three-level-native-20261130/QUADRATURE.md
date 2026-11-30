# Coupled quadrature refinement protocol

Declared before these calculations, 30 November 2026.

Fixed-population transfer agreement does not establish quadrature accuracy after
populations respond to the radiation. After the initial native continuation is
complete and all sixteen requested comparisons pass, test all sixteen solved
states at 128/128, 64/256, and 128/256. Initialize from each qualified native
64/128 state, not from the independent population reference. Solve again at each
setting; do not hold populations fixed. Use the same Newton method, numerical
bounds, convergence and energy checks. Do not change source files during runs.

Compare every cell population and total escaped power of 128/256 with:

- the original 64/128 state (combined refinement);
- 64/256 (angular refinement);
- 128/128 (frequency refinement).

Require maximum absolute cell-population difference <=1e-6 and relative total
escaped-power difference <=1e-5 for each separate comparison. These budgets
are stricter than the later 1e-4 population and 1e-3 flux spatial criteria.
Require every new solve to meet the existing residual, normalization, bound,
positive-opacity, and both energy criteria. A failed solve or comparison stays
failed; no alternate starts or automatic threshold changes are allowed.
Retain each input, output, timing, failure, source identity, and baseline identity.
Verify manifests before reporting a complete acceptance decision.

A passing study qualifies these eight-cell angular/frequency settings only.
Spatial convergence, physical validation, electron/charge closure, geometry,
real rates, and app admission remain open. Spatial refinement must come next.
