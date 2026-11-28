# Corrected benchmarks and convergence checks

Date: 2026-11-27. Status: offline numerical work. No new app integration.
Evidence: `output/physics-validation-followup/`. All device qualification gates remain closed.

## Spectrum comparison defects

**Problem.** The photon calculation was compared with the adjacent measured energy interval.
The original OKTAVIAN tables give explicit lower and upper edges.
The JADE photon CSV labels the lower edge; its neutron CSV labels the upper edge.
`published.py` previously used the neutron convention for both particles.
In simple terms, it compared neighboring parts of the photon spectrum.

**Fix.** `align_spectrum` matches the supported physical intervals for each particle.
It excludes the unsupported first neutron interval and last photon interval.
It preserves the source normalization and transport physics.
This uses the original interval definitions and avoids fitting a correction to measured values.
Regression tests distinguish both conventions.
Schema 3 records replace schema 2 comparisons; the report rejects stale schemas.
Historical results remain on disk.

A second defect affected energy-band summaries.
Selecting whole bins by upper endpoints counted boundary bins twice and misplaced bins crossing a band boundary.
The fix integrates each histogram bin only over its overlap with the requested band.
Neutrons use logarithmic energy width; photons use linear energy width.
A partition test checks conservation across a band boundary.
This preserves the histogram interpretation instead of discarding boundary bins.

| Seed-202 calculation | Median photon C/E, old → corrected |
| --- | --- |
| Copper, original transport | 1.47621 → 1.31607 |
| Copper, reference neutron cutoff | 1.46669 → 1.31742 |
| Chromium, original transport | 1.08870 → 1.02237 |
| Chromium, reference neutron cutoff | 1.08836 → 1.02205 |

C/E means calculated divided by experimental value.
These are descriptive medians, not uncertainty-weighted acceptance statistics.
Corrected band records: `alignment-correction-v2.json`.
Plots and sensitivity report: `output/benchmark-sensitivity-report-v5/`.
The earlier `alignment-correction.json` predates the band-integration fix.

`official_oktavian.py` reads the supplied MCNP MCTAL outputs and verifies tally dimensions and totals.
It applies the same corrected experimental alignment.
These are archived reference calculations, not new local MCNP runs.
Copper photon medians span 1.169–1.552 across four reference libraries.
The ENDF/B-VIII.0 copper result is 1.346; chromium is 1.059.
Our local transport uses ENDF/B-VII.1, so this is not a controlled code-equivalence comparison.
The shared copper excess supports further benchmark-response and nuclear-data investigation.
It does not identify the remaining cause or define a probability distribution.

Primary source: [IAEA OKTAVIAN benchmark](https://www-nds.iaea.org/conderc/oktavian).
Archive extracts, original experimental intervals and reference outputs are retained under `official-oktavian/`.
Reference comparisons: `official-mcnp-comparison/summary.json`.

## Direct stainless-steel evidence

The previous bulk-block pilot omitted facility details and had poor deep-detector precision.
A transverse weight-window trial did not establish a precision improvement.
Its 100,000-history results remain in `fng-focused-606/`.
No result was discarded because it disagreed with experiment.

The complete public FNG-STR streaming model provides a stronger independent alloy test.
It includes the supplied 506-cell facility model, correlated source, weight windows and IRDFF-II foil responses.
`official_fng.py` exports that model without rewriting its geometry or fitting response factors.
It records input hashes, exported XML, seed and histories.
It maps measured foil groups by cell ID and applies the supplied foil volumes once.
Missing measurements remain missing. Zero-score bins remain unresolved.
Changed archived inputs and exported XML are rejected before comparison.

A local setup defect initially expanded natural carbon into unavailable C12/C13 evaluations.
OpenMC reads its configuration when Python imports it.
Changing only the process environment after import did not update that configuration.
In simple terms, the exporter used the wrong list of available isotopes.
The adapter now sets OpenMC's library configuration before material construction.
This preserves the archive's natural-carbon material and uses the local library's C0 evaluation.
It avoids inventing a replacement isotope composition.
The failed export/run remains under `fng-str-onaxis-909/`; its corrected run uses `909-v2/`.

The 40,000-history pilot has empty deep bins.
The 1,000,000-history seed-909 run resolves near-source threshold responses.
At the first monitor, Al27, Nb93 and Ni58 C/E are approximately 1.040, 1.042 and 1.137.
Their relative Monte Carlo standard errors are approximately 1.1%, 1.1% and 1.4%.
Deep and capture responses remain poorly sampled; some scores are zero.
The supplied high-history Ni58 calculation also exceeds the first measurement, with C/E approximately 1.120.
Those CSV values are calculations, not extra experimental evidence.
Their transport library is not established here.

An independent 4,000,000-history run uses seed 1001.
Its first-monitor Al27, Nb93 and Ni58 C/E values are 1.0464, 1.0487 and 1.1346.
Relative Monte Carlo standard errors fall to approximately 0.61%, 0.61% and 0.64%.
The near-source nickel excess persists across seeds and resembles the supplied calculation.
A common normalization change would not reconcile the different foil responses.
No normalization adjustment was applied.
Deep responses still include zero scores and relative errors approaching 100%.
More histories alone are inefficient there; the deep-response variance-reduction strategy needs review.
Both seed comparisons remain in their `official-comparison.json` records.

FNG-STR is a streaming experiment, distinct from the older homogeneous steel-block benchmark.
It does not resolve the older source-interpretation ambiguity or validate the beam-target device.
Primary source: [IAEA FNG streaming benchmark](https://www-nds.iaea.org/conderc/fng_str).
The full archive remains under `official-fng-str/`.

## Clamp convergence

**Problem.** A rigid radial restraint terminates at a sharp free corner.
That ideal boundary can produce a singular stress field: a finer mesh produces a larger local peak.
In simple terms, the ideal clamp concentrates force at a corner with no physical length scale.
Stable integrated plastic work does not prove a stable peak strain.

**Fix and scope.** An explicit `back-radial-spring` option adds finite radial mount stiffness.
It preserves axial back support and leaves existing rigid-clamp behavior unchanged.
Axisymmetric boundary quadrature applies traction proportional to radial displacement.
Tests check exact annular spring energy, the zero-stiffness limit and invalid stiffness.
This makes mount compliance an explicit scenario input rather than smoothing or capping a divergent stress.
It is preferable when a finite mount stiffness is physically justified.
It does not supply missing measurements or eliminate every corner effect.

All following cases use a synthetic homogeneous coupon, not measured copper, steel or LiT constitutive data.
At assumed stiffness 1e11 Pa/m, 8/16/32 cells give peak stresses 4.21836/4.21873/4.21945 MPa.
The last mesh change is approximately 0.017%.
At 1e12 Pa/m, integrated plastic work changes by approximately 0.32% from 16 to 32 cells.
Peak plastic strain still changes by about 2.2%.
The 8/16/32 load-step checks separate load-increment sensitivity from spatial refinement.
At 1e13 Pa/m, peak strain continues to increase with mesh refinement.
That failure gate remains closed.

Records: `clamp.json` and `clamp-refinement.json`.
A physical clamp geometry, contact model and relevant material properties remain necessary for a device failure claim.
No universal mount stiffness was inferred from these synthetic checks.

## Delayed activation heating

**Problem.** A frozen steady snapshot cannot verify the thermal response to a changing decay source.
It omits heat storage and source evolution after shutdown.
In simple terms, it holds the shutdown heat source constant forever.

**Fix.** Sixteen new native photon runs cover 10.5, 11, 12 and 15 seconds.
Both backings use 8 and 16 inventory source cells per layer.
Each run uses 300,000 photon histories and passes the recorded energy-balance check.
`delayed_transient.py` conservatively remaps inventory charged power and transported photon power independently.
It reads the actual photon scoring mesh and rejects changed persisted dependencies.
It combines piecewise-linear source snapshots with native transient heat conduction.
Prompt beam heating is absent from this calculation.

The initial incremental temperature is zero at shutdown.
Thus, these results give the delayed-only contribution, not the total temperature of a previously heated target.
Charged energy stops locally by assumption; no charged-particle transport was added.
Thermal coefficients remain app scenario inputs, not validated material properties.

An independent consistent finite-element solution uses exact time integration of each linear source interval.
Its regression tests check an independent steady solution and invariance under source-knot subdivision.
This separates time integration error from spatial discretization error.
It avoids treating agreement between two time-step sizes as an independent physical validation.

At 8/16/32 graded time steps, maximum transient errors are about 1.97%/0.808%/0.283%.
At 64/128 steps, they fall to about 0.0790%/0.02085% for both backings.
Spatial checks use 8/16/32 thermal cells per layer with the source and time sequence fixed.
Inventory source refinement and snapshot-spacing checks are recorded separately.
At 128 steps and 16 source cells per layer, final delayed-only rises are approximately:

| Backing | Rise at 15 seconds |
| --- | --- |
| Copper | 0.350288 microkelvin |
| AISI316 scenario | 0.343015 microkelvin |

A coarser source timeline changes the final rise by less than 0.001% in these cases.
This does not bound unsampled decay transients, photon sampling uncertainty or omitted reaction branches.
The photon scoring mesh itself is unchanged by inventory refinement.
Activation branch completeness, stored-energy closure, cutoff losses and charged stopping remain open gates.

Records: `delayed-*/spatial-decay-results.json`, `transient-v2-*/delayed-transient-results.json` and native run logs.
The first uniform-time pilot remains historical; graded stepping resolves its early transient more accurately.

## Verification and integration gate

- Native engineering tests: 40 passed.
- Native SALAMANDER helper tests: 67 passed.
- `npm run typecheck`: passed.
- `npm run build`: passed, with the existing bundle-size advisory.
- `git diff --check`: passed.

Test commands use `/Users/noahs/Developer/salamander-env/envs/moose/bin/python`:

```sh
python -m unittest discover -s scientific/reactor-engineering -p 'test_*.py'
python -m unittest discover -s scripts/salamander -p 'test_*.py'
```

All transport and thermal jobs use native tools with one thread. Docker is not required.
Numerical verification does not close experimental disagreement or device-data gaps.
No new result is connected to the app.

Machine gate record: `output/physics-validation-followup/validation-summary.json`.
All 18 current transient records and 16 photon records passed recursive dependency-hash checks.
The numerical time diagnostic uses 0.1% relative error; it is not a device acceptance criterion.
