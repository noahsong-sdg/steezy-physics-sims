# Two-backing combined uncertainty study

Date: 1 December 2026. Status: six numerical levels and the separate audit pass; physical acceptance remains open.

## Problem, cause, and calculation

Earlier film-capacity and contact/coolant campaigns varied separate input sets.
A pass in each campaign did not test their intersection.
The new calculation combines the low film-capacity hypothesis, poorer contact, lower coolant flow, and lower conductivity.
It reuses the existing thermal solver, conservative nuclear remap, and interface-source partition.
This tests the missing combination without another solver or changes to retained evidence.

The [prospective protocol](../../requirements/studies/S-02-MATCHED-CORNER.md) fixes both backings and three joint levels before execution.
Film capacity is 50000 J/(m³ K), contact resistance is 1e-4 m² K/W, and coolant flow is 0.075 kg/s.
Backing conductivity is 0.8 times its retained value.
These are sensitivity hypotheses, not measured uncertainty distributions or qualified material properties.
The same source, composition, film thickness, and column remain fixed.

The primary charged source and retained nonnegative prompt envelope enter one thermal solve.
Changing contact repartitions interface heat between adjacent cells while preserving its integral.
The source and thermal histories use the same left-held source convention.
The runner reconstructs total deposited energy independently from both input histories.
The separate auditor checks source identities, saved levels, final energy, and full-history refinement arithmetic.

## Results

| Backing | Combined-source peak, K | First history change, K | Final history change, K | Peak coolant, K |
| --- | ---: | ---: | ---: | ---: |
| Copper | 429.35062 | 0.0946150 | 0.0296235 | 296.33721 |
| Stainless steel 316 | 523.37796 | 0.0936740 | 0.0472757 | 296.33589 |

Both final changes decrease and pass the unchanged 0.05 K criterion.
The first changes exceed 0.05 K and remain retained.
Here, the history contains the spatial maximum at every retained source time.
It does not test the complete spatial field or unsampled intermediate times.
The single largest temperature cannot replace this retained peak history.
For example, copper's final peak-value change is only 0.0006273 K, while its final full-history change is 0.0296235 K.
Using the smaller number as the history error would misstate the convergence evidence.

All six levels pass the existing scaled 1e-5 energy criterion.
At the finest level, primary deposition integrates to 9992.76249 J for both backings.
The conservative localization envelope adds 0.0902201 J for copper and 0.0939058 J for steel.
Maximum energy residuals are 1.30e-6 J and 2.13e-6 J.
Source-integral differences remain below 6.32e-9 J.

After 10 s exposure and 5 s cooldown, copper retains 16.6402 J and exports 9976.2125 J through the coolant.
Steel retains 43.6376 J and exports 9949.2188 J.
Both accounts close against their respective primary-plus-envelope deposited energies.
Pump electrical energy is 5.30951 J and remains outside the deposited-target-heat account.
Neither case triggers the retained single-phase coolant temperature flag.

The earlier matched baseline brackets were approximately 398.211 K and 471.645 K.
The tested combined assumptions therefore shift calculated peaks by about 31 K and 52 K.
Those shifts exceed the baseline prompt increment of approximately 0.001 K.
For this declared temperature question, resolving boundary and material assumptions has higher value than further tiny-increment refinement.
This comparison does not settle shutdown dose, long exposure, inventory, or activation completeness.

## Interpretation and limits

Copper remains cooler for this tested matched pair.
A single combined corner does not prove monotonicity or cover every correlated input combination.
Neither result is an operating allowance, a measured device temperature, or a universal backing ranking.
Joint radial/coolant/time refinement does not isolate each error or bound continuum error.
Depth resolution, source sampling, and physical model discrepancy remain separate requirements.

The envelope assigns the full secondary budget to every spatial bin.
It therefore overcounts physical power and tests localization conservatively.
Five reported standard errors do not establish simultaneous coverage or bound unsampled physics.
The result is a conditional temperature sensitivity, not an exact nuclear deposition field or confidence interval.
Delayed heat is not included in this prompt envelope.

The film column and thickness imply the retained low-density scenario, not an established solid LiT law.
The capacity hypothesis uses a crystalline LiH comparison, not measured LiT properties.
Changing capacity alone does not repair the joint density, stopping, conductivity, composition, and microstructure definition.
The coolant channel and surface mapping remain prescribed.
The existing exclusions for the coolant transition range remain unchanged.

Physical limits still require applicable film properties, deposited-source evidence, contact, coolant geometry, supports, and load histories.
Temperature alone cannot establish thermal stress, fatigue, failure, boiling margin, tritium retention, or irradiation life.
Original neutron benchmark, deep-steel detector, activation, material, and mount gates remain open where previously recorded.
No conditional result enters the app solver.
Tutorial 7 supplies the input table, source distinction, prediction, and assessment.

## Reproduction and checks

Use the existing native scientific environment with OPENBLAS_NUM_THREADS=1 and OMP_NUM_THREADS=1.
Run `scientific/reactor-engineering/matched_corner.py` with a fresh output directory.
Then run `scientific/reactor-engineering/audit_matched_corner.py` against that directory.
The calculation runs one backing and one level at a time.
No Docker service or new scientific environment is required.

Retained results are in `output/graduate-target-matched-corner-20261201`.
The source, protocol, input, transport, and level hashes are recorded in its campaign and audit.
The independent audit reproduces both full-history errors and final energy ledgers without another transport run.
Four new matched-corner tests and five existing prompt-response tests pass.
They cover stale times, nonfinite histories, omitted storage, source integrals, pump separation, and peak-only false acceptance.

The numerical comparison and code review do not replace an independent human reproduction or learner assessment.
Keep those graduate requirements open.
