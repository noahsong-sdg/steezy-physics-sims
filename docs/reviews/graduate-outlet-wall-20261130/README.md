# Wall capture competing with extraction — 30 November 2026

## Result and meaning

All 108 cases pass the [declared transport and continuum criteria](../../requirements/studies/S-01-OUTLET-WALL.md).
The model combines finite radial extraction regions with irreversible outer-wall capture.
It keeps separate cumulative species inventories for product, tails, gas, and captured material.
The gas can approach steady operation while captured wall inventory continues to increase.

At nominal tau = 0.5 s and region width = 0.125:

| Capture strength, kappa tau | Light-product purity | Light recovery | Product rate, initial inventory/s | Captured fraction of total feed |
|---|---:|---:|---:|---:|
| 0 | 8.0449% | 33.5076% | 0.632259 | 0% |
| 1 | 8.0805% | 18.5219% | 0.347952 | 55.5775% |
| 10 | 7.9577% | 10.2929% | 0.196346 | 85.2091% |

These are conditional sensitivity cases, not measured material coefficients.
Purity alone hides the large loss in recovered light species.
Strong capture can also reduce purity, because capture changes the full radial inventory and transport balance.
Rates remain normalized to initial inventory per second.
No physical production rate follows without an applicable physical inventory.

## Wall boundary and precision fix

The last finite-volume cell stores an average density, not the density at the wall.
Applying a continuum capture law directly to that cell would omit the boundary transport resistance.
The new half-cell fit relates cell density, wall density, radial transport, and capture flux.
The independent collocation model applies the continuum Robin condition directly.
No wall temperature, material sticking law, desorption, or saturation model is inferred from this fit.

The first eight-interval integral passes the transport comparisons but fails a stricter analytic boundary-coefficient test.
At zero drift, 32 cells, and kappa = 200/s, coefficient error is about 2.96e-9/s.
The test target is 1e-10/s.
The eight-interval CSV, evidence, source, protocol, and failed test output remain beside the final results.
An extra terminal blank line was removed from the captured test log.

The 32-interval follow-up passes the unchanged coefficient test and transport criteria.
This corrects numerical quadrature precision without changing the physical capture condition.
It also preserves the original acceptance budgets.
Using more spatial cells alone would not verify the boundary integration routine at its declared coarser settings.

## Evidence and compatibility

The [final evidence](../../../output/graduate-outlet-wall-20261130/evidence.json) records all comparisons and retained first-campaign identities.
The largest finest Rust/continuum relative observable difference is 5.5779e-5 against a 0.002 budget.
The largest absolute captured-fraction difference is about 1.21e-5 against a 0.002 budget.
All gas steady-balance, cumulative species-ledger, and refinement checks pass.
Zero capture reproduces all 36 retained extraction results exactly, including their balance fields.
Five malformed-output controls reject stale, missing, duplicate, nonfinite, and undeclared cases.

All 12 Rust tests pass, including the logarithmic zero-drift boundary reference and zero-capture compatibility.
All five Python continuum tests pass, including unchanged zero-rotation composition with capture.
The original no-capture continuum and extraction evidence files remain unchanged.
No production app behavior changed.

## Remaining physical limits

This boundary absorbs gas permanently with a prescribed coefficient.
Finite storage, re-emission, isotope-dependent surface properties, wall temperature, and condensed-phase dynamics remain absent from this combined study.
The earlier wall studies contain separate evidence for some of these effects; this calculation does not yet couple them.
Feed geometry, outlet flow, discharge coupling, physical diffusivity, and experimental validation remain open.
The result does not establish a device capture fraction or company performance.

## Reproduction

Build `scientific/continuous-extraction/outlet_wall.rs` with `rustc -O`.
Run the binary without arguments and retain its CSV output.
Run `scientific/continuous-extraction/audit_outlet_wall.py` with NumPy and SciPy in the scientific Python environment.
The audit checks the retained first-campaign identities and writes the final evidence file.
Build the Rust driver with `rustc --test` to run its 12 tests.
Run `scientific/continuous-extraction/test_outlet_continuum.py` for the five Python controls.

## Repository checks

`npm run typecheck`, `npm run typecheck:infrastructure`, `npm run build`, and `npm run check:site` pass.
`git diff --check` passes.
The build retains its existing large-chunk warning.
The final continuum audit passes all declared criteria and checks the retained first-campaign source identities.
