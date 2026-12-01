# Beam-target transport checks — 2026-11-26

Both backing cases completed. The backing checks pass. Film spatial heating remains unresolved.
The results remain offline. Do not use them as a qualified whole-target heating field.

## Results

The reference population is 100000 particles per batch, 30 batches, and three independent seeds.
Each reference run therefore uses three million source histories.

| Backing | Mean backing heating | Approximate 95% half-width | Worst backing-bin relative standard error |
| --- | ---: | ---: | ---: |
| Copper | 0.183379 mW | 0.000638 mW | 0.953% |
| 316 stainless reference | 0.211324 mW | 0.000690 mW | 1.188% |

These values include neutron, photon, and locally deposited electron/positron heating.
They exclude primary beam stopping and fusion-alpha deposition, which the app calculates separately.
They do not establish which backing gives a lower temperature or longer service life.

For the stated scenario, stainless backing heating is approximately 15.2% higher than copper heating.
This comparison depends on the specified thickness, radius, composition, density, and source approximation.

## Convergence evidence

The study completed 40 successful SALAMANDER runs and 75.18 million source histories.
Historical mesh and carbon-data failures remain separate from these successful runs.

| Check | Copper | Stainless |
| --- | --- | --- |
| Backing heat uncertainty below 5% | Pass: 0.348% | Pass: 0.326% |
| Backing depth-bin standard errors below 10% | Pass | Pass |
| Source refinement within 1%, including paired uncertainty | Pass | Pass |
| Mapping refinement preserves the integral | Pass | Pass |
| Refined depth bins sum to coarse depth bins | Pass | Pass |
| Film depth bins resolved | **Fail** | **Fail** |

Particle populations were 1000, 10000, and 100000 per batch, with seeds 101, 202, and 303.
Source resolutions were 100, 400, and 1600 depth bins.
Mapping meshes used 32, 64, and 128 sectors.
Depth tallies used 8 and 16 bins per material.

Source comparisons use paired differences with the same seeds.
The reported backing uncertainty takes the larger of two estimates:
the three-seed Student-t half-width, and an approximate pooled-batch half-width.
The pooled-batch estimate uses a multiplier of 1.987.
These numerical uncertainty estimates do not include uncertainty in material data or source physics.

Changing mapping resolution left the integrated result unchanged at output precision.
After unit conversion, the largest mapped-integral relative error was 2.87e-14.
The largest coarse-versus-rebinned depth difference was 6.78e-20 W.
This checks conservative tally mapping. It is not a thermal mesh convergence test.

## Unresolved film heating

The combined film estimate is 2.10e-8 W, with a combined batch standard error of 5.73e-9 W.
At reference resolution, 10 of 24 film depth bins across the three seeds have no scored heating.
Both backing cases show this result. Empty bins cannot establish zero physical heating.

The film has a very small neutron interaction probability.
Direct Monte Carlo sampling therefore gives few heating events in each film bin.
More source bins do not fix this sampling problem.

Before using a spatial film-heating field, test variance reduction or a separately verified low-variance estimator.
Compare the revised estimator with direct sampling in a thicker verification film before applying it here.
Do not replace empty bins with a floor, interpolate them as converged values, or relax the statistical gate.

The next thermal case must also include primary beam and alpha heating.
It needs thermal mesh checks and, if feedback is enabled, coupling convergence checks.
Current transport uses a cold target, an isotropic laboratory source, and local secondary-electron deposition.
No experimental validation, full electron transport, temperature feedback, activation, or structural response was established.

## Verification

- `python -m unittest discover -s scripts/salamander -v`: two tests passed, including mesh IDs, carbon-data selection, and stale source rejection.
- `hit validate` on all 40 successful inputs: passed.
- All 40 statepoints: verified seed, particles, 30 batches, and enabled photon transport.
- All 40 runs: particle and depth-tally integrals agree with material heating to 1e-12 W.
- All 40 runs: mapped integrals agree within 1e-9 relative after Cardinal's documented unit conversion.
- Source hashes match the current app source files.
- Resume validation checked all 40 stored source snapshots without repeating simulations.
- `npm run typecheck`: passed.
- `npm run build`: passed, with Vite's large-chunk warning.

Raw evidence: `/Users/noahs/Developer/fusion-framework-benchmark/beam-target-convergence/`.
The directory contains `protocol.json`, `runs.json`, `summary.json`, `verification.json`, and `provenance.json`.
Each successful case retains XML inputs, the MOOSE input, a source snapshot, statepoint, CSV, and run log.
