# Finite radial removal regions — 30 November 2026

## Result and physical interpretation

All 36 cases pass the [declared protocol](../../requirements/studies/S-01-OUTLET-REGIONS.md).
The calculation removes gas only from selected inner and outer volume regions.
It keeps uniform feed, prescribed rotation, temperature, and diffusivity.
It solves species transport and inventory, but not outlet hydrodynamics.

| Nominal tau, s | Region width in r²/R² | Light-product purity | Light recovery | Product rate, initial inventory/s | Total gas inventory |
|---|---:|---:|---:|---:|---:|
| 0.05 | 0.125 | 7.8356% | 32.4096% | 6.27878 | 1.36154 |
| 0.05 | 0.5 | 7.7182% | 45.0392% | 8.85826 | 1.00000 |
| 0.5 | 0.125 | 8.0449% | 33.5076% | 0.632259 | 1.00346 |
| 0.5 | 0.5 | 7.8308% | 41.4846% | 0.804178 | 1.00000 |
| 5 | 0.125 | 8.1122% | 34.0628% | 0.0637401 | 0.965426 |
| 5 | 0.5 | 7.8547% | 40.8063% | 0.0788623 | 1.00000 |

Feed contains 7.59% light species by number.
Width is a fraction of cylinder volume, not radius or physical aperture area.
The removal coefficient is 1/(2 width tau) in each region and zero elsewhere.
Its volume integral stays fixed, but the weighted inventory and actual removal change.
For steady operation, mean residence time equals total gas inventory divided by total feed rate.
For nominal tau = 0.05 s and width = 0.125, it is 0.06808 s.

Narrower sampling increases purity in this model and reduces recovery and product rate.
The result shows why an equilibrium inventory cut cannot establish delivered separation performance.
These scenarios are not measured outlet designs or uncertainty distributions.

## Implementation and compatibility

The existing radial step accepts one uniform removal coefficient.
It cannot represent removal confined to finite radial regions.
In simple terms, the original rule takes gas from every cell, even between the proposed collection regions.

The shared implicit step now accepts a removal coefficient for each cell.
The existing scalar entry point supplies the same coefficient to every cell.
Face fluxes, backward-Euler time integration, and the side-wall exchange terms retain their existing definitions.
This reuses one conservative transport calculation instead of adding a separate solver.
A profile must contain one finite nonnegative coefficient per cell, with at least two cells.

The original 27-row uniform campaign remains byte-identical after this change.
A direct test also requires exact equality between uniform scalar and profile steps.
The app does not import this offline reference; no app behavior changed.

## Numerical evidence

The [evidence file](../../../output/graduate-outlet-regions-20261130/evidence.json) retains all case identities and source hashes.
The largest finest/previous-grid relative difference is 0.000167262 against a 0.002 budget.
Every case passes the species-ledger and steady-outflow criteria.
The uniform-region limit passes comparison with the independent continuum reference.
Five malformed-output controls reject stale, missing, duplicate, nonfinite, and undeclared cases.
Nine Rust tests pass, including local removal balance, uniform compatibility, zero-rotation composition, and invalid profiles.

The finite-region cases have refinement and conservation evidence.
They do not yet have an independent continuum comparison for their discontinuous removal coefficient.
Wall loss, physical feed geometry, outlet flow, discharge coupling, and physical inventory remain open.
No kilograms-per-day or company-performance claim follows from these normalized results.

## Reproduction

Build `scientific/continuous-extraction/outlet_regions.rs` with `rustc -O`.
Run the binary without arguments and retain its CSV output.
Run `scientific/continuous-extraction/audit_outlet_regions.py` with the scientific Python environment.
The audit requires NumPy, SciPy, and the adjacent continuum auditor.
Build the Rust driver with `rustc --test` to run its nine tests.

## Repository and adjacent checks

`rustc --test scientific/continuous-extraction/radial_surface.rs` passes all 10 tests.
`rustc --test scientific/continuous-extraction/wall_film.rs` passes all 16 tests.
These checks cover adjacent side-wall exchange and finite-film invariants; some imported tests overlap.
`npm run typecheck`, `npm run typecheck:infrastructure`, `npm run build`, and `npm run check:site` pass.
`git diff --check` passes.
The build retains its existing large-chunk warning.
