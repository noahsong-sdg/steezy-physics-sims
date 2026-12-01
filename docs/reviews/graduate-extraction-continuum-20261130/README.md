# Steady extraction continuum comparison — 30 November 2026

## Result

The [declared protocol](../../requirements/studies/S-01-EXTRACTION-CONTINUUM.md) passes its independent continuum and cell-refinement criteria.
The Rust driver calls the existing radial transport step without changing its equations.
The independent Python calculation solves the continuum flux and density boundary-value equations.
It does not reuse the finite-volume matrix.

| Residence time, s | Light-product purity | Steady light recovery | Product rate, initial inventory/s |
|---|---:|---:|---:|
| 0.05 | 7.7182% | 45.0392% | 8.85826 |
| 0.5 | 7.8308% | 41.4846% | 0.804178 |
| 5 | 7.8547% | 40.8063% | 0.0788623 |

Feed contains 7.59% light species by number.
The normalized feed rate is 1/tau, so this table changes feed rate with residence time.
It is not a comparison at fixed throughput.
These are steady outlet quantities, not equilibrium inventory cuts or integrated startup recovery.

## Why this comparison was needed

The previous independent reference uses a matrix exponential of the same spatial discretization.
That comparison tests time integration but cannot independently establish continuum spatial accuracy.
In simple terms, two methods can agree because they share the same spatial approximation.

The new comparison uses collocation on an adaptive mesh for the continuum flux equations.
A singular-term matrix enforces a regular axis without removing an inner cylinder.
This checks the existing transport method without changing app behavior or adding another production solver.
A second implementation of the same matrix would not close this evidence gap.

## Evidence

The [evidence file](../../../output/graduate-extraction-continuum-20261130/evidence.json) records all 12 Rust rows and three independent comparisons.
The largest finest-grid observable difference is 7.8975e-8 relative, against a 0.002 budget.
All observable errors decrease with cell refinement.
The largest continuum resolution difference is 2.2492e-10, against a 1e-6 budget.
The largest continuum species-balance error is 2.7290e-13, against a 1e-8 budget.
Five malformed persisted-output controls pass, including a stale schema and an undeclared grid.

Two Python tests verify uniform density at zero rotation and unchanged composition for equal masses.
Five existing Rust tests also pass through the imported reference module.
They cover no separation, closed/feed-only balance, implicit total inventory, rotation reversal, and invalid configuration.

## Scope limits

Rotation, temperature, and diffusivity remain prescribed.
Feed is distributed uniformly in volume; removal is uniform and routed by radial region.
There is no solved inlet jet, outlet velocity field, end flow, pumping conductance, or wall loss.
Total inventory is normalized to one, not constrained by a device pressure and phase model.
Thus, product rate is initial inventory per second, not particles per second or kilograms per day.
A chosen inventory can scale these equations, but physical applicability must be checked before interpreting that rate.
No discharge efficiency or energy-per-product claim follows from this comparison.
No company performance or experimental validation is established.

## Reproduction

Build `scientific/continuous-extraction/steady.rs` with `rustc -O`.
Run the binary without arguments and retain its CSV output.
Run `scientific/continuous-extraction/audit_steady.py` with NumPy and SciPy in the scientific Python environment.
The audit expects the retained campaign directory and writes its evidence file there.
Run `scientific/continuous-extraction/test_steady.py` for the analytic continuum controls.
Build the Rust driver with `rustc --test` to run the imported reference tests.

## Repository checks

`npm run typecheck` and `npm run typecheck:infrastructure` pass.
`npm run build`, `npm run check:site`, and `git diff --check` pass.
The build retains its existing large-chunk warning.
The continuum audit passes all declared criteria.
No production app code changed.
