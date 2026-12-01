# Current-target inventory and delayed heat

Date: 30 November 2026.
Scope: both target backings, the retained beam source, ten seconds of irradiation, and five seconds of cooling.
These are numerical scenario results. They do not validate Marathon hardware.
Physical qualification and live solver admission remain false.

## Coverage correction, 1 December 2026

The [isomer and electron follow-up](../graduate-isomer-electron-20261201/README.md) supersedes the coverage interpretation below.
The earlier gate checked listed reaction channels. It did not detect missing neutron evaluations for states with empty reaction lists.
Thus the reported gate pass does not cover every missing neutron state.
The new library-membership check and expanded same-isotope production test retain this limit explicitly.
The original numerical results and receipts remain unchanged.

## Source and reaction controls

The old inventory used a different geometry. Its atom counts and heat cannot transfer to the current disk.
The new inventory uses the full 70 mm target radius, actual film and backing thicknesses, and the beam footprint.
It includes initial tritium activity, tritium consumption, daughter production, depletion, and neutron reactions on generated products.

Four fresh neutron cases use 1.6 million source histories each.
Seeds 707 and 808 use a new fourteen-interval angular proposal for each backing.
The physical isotropic source stays unchanged. This tests a different sampling proposal, not a different neutron source.
All four local precision gates pass. All ten seed and proposal comparisons pass.
The largest local flux standard error is 0.976%. The largest positive aggregate reaction standard error is 5.95%.
Isotope sums and spectral integrals close within 1.9e-15 relative error.
The highest sampled native memory is 767840 KiB, below the declared 1.2 GiB limit.

Initial-material reactions use native isotope-specific continuous-energy tallies.
Generated-product reactions retain two grouped spectra. A group-refinement comparison does not remove every possible within-group bias.
The steel transport library uses natural carbon. The inventory uses separate C12 and C13 TENDL evaluations.
That evaluated-library difference remains explicit.

## Inventory results

| Quantity | Copper | Stainless steel |
|---|---:|---:|
| Initial intrinsic decay emission | 25.0195 µW | 25.0195 µW |
| Nominal recoverable emission at 15 s, seed 808 | 25.8405 µW | 25.2069 µW |
| Residual-branch time-uniform emission envelope, approximately | 117.35 µW | 59.97 µW |
| Largest residual-branch unsupported-path probability bound | 6.34e-13 | 8.81e-10 |

The declared unsupported-path criterion is 1e-9.
The steel result passes with little margin. Do not report complete activation coverage from that pass.
The bound is conditional on the retained paths, sampled spectra, data, and five-standard-error rate allowances.
Those allowances do not form a simultaneous confidence interval for all rates.
An empty sampled energy bin does not establish zero physical flux.

The broad branch test assigns every evaluated residual state the full channel production coefficient.
It preserves any original product multiplicity. It deliberately overcounts competing residual branches.
It tests sensitivity within the selected residual-state support; it does not identify the correct branch fractions.
It also does not add all same-isotope inelastic-isomer paths.

The first steel branch envelope failed because Fe53_m1 had no selected neutron evaluation.
The new library adds its [published TENDL-2025 evaluation](https://tendl.imperial.ac.uk/tendl_2025/neutron_files/Fe/Fe053m/lib/endf/n-Fe053m.tendl).
The code checks its state identity before reconstruction and retains raw and processed hashes.
It preserves the earlier failing library and inventories.
W180_m1 and W186_m1 requests returned HTTP 404. Do not substitute zero reactivity for these missing evaluations.

## Emission, deposition, and escape

Ten fresh photon cases test two history times, photon refinement, and a combined neutron-seed/energy-grid control.
All energy balances and six compatibility comparisons pass.
The native model uses each cylindrical inventory region as a separate evaluated photon source.
It includes local electron energy transfer and thick-target bremsstrahlung through OpenMC's photon treatment.
This does not resolve the ranges of charged particles emitted directly by radioactive decay.

| At 15 s, fine nominal photon run | Copper | Stainless steel |
|---|---:|---:|
| Emitted photon power | 359.58 nW | 103.22 nW |
| Deposited photon power in the target | 19.70 nW | 4.55 nW |
| Deposited photon power in the whole assembly | 316.72 nW | 78.93 nW |
| Escaped photon power | 42.81 nW | 24.14 nW |
| Separate charged decay emission | 25.4809 µW | 25.1037 µW |

Target deposition is only part of assembly deposition. Radiation can leave the target and heat another component.
Balance residuals include Monte Carlo uncertainty. The retained receipt gives their errors and acceptance allowances.
A passed compatibility test does not imply five-percent relative precision for every deposition bin.

## Conditional temperature study

The temperature study uses the largest regional time-uniform residual-branch envelope across both seeds and energy grids.
It tests uniform local deposition and deposition of the whole emission within the beam-footprint film.
It applies these constant sources throughout the retained 15-second history.
It tests both retained film heat-capacity hypotheses with each backing.
Three radial, depth, coolant, and time resolutions test the complete added-temperature history.

These are deposition hypotheses, not universal bounds on microscopic temperature.
They exclude unknown production channels, temperature-dependent properties, charged ranges, and source feedback.
Linear addition to a primary temperature history requires the same coefficients and thermal operator.
All 24 solves pass energy balance. All eight final full-history differences pass the 0.005 K criterion.
The largest added temperature is 1.2382e-5 K for copper and 1.0727e-5 K for steel.
Read the errors, source powers, and refinements in the [audited receipt](evidence/summary.json).
These increments are conditional on the two deposition hypotheses. They do not certify safe operation.

## Corrections and their causes

| Problem and technical cause | Simple explanation | Fix and reason for this choice |
|---|---|---|
| Old volumes and source regions gave different initial atom counts. | The earlier calculation described a different target. | Construct atoms from actual material densities and cylindrical volumes. This avoids a fitted scale factor. |
| Native film rates could overwrite rates for products generated in the backing. | A film measurement did not apply to another material. | Replace rates only within the matching original material. This preserves valid backing rates that a global replacement would erase. |
| A branch envelope discarded coefficients above one. | The proposed upper estimate lost product multiplicity. | Preserve the total original coefficient before adding alternative residual states. Do not relax the dominance check. |
| The original archive had natural carbon but no separate C12/C13 MT5 records. | The requested isotope data were in another retained library. | Read isotope product yields from those explicit TENDL files. Do not invent products or silently omit the channel. |
| Missing Fe53_m1 reactivity stopped the wider steel path bound. | A populated product lacked neutron data. | Add a separate, identity-checked evaluation. Preserve the previous failure instead of weakening its criterion. |
| A NumPy Boolean could not enter a JSON receipt. | The calculation finished but its result could not save. | Convert the predicate to a native Boolean. This avoids a custom serializer and preserves standard JSON. Test the written receipt. |
| Two Python files used the module name `thermal`. | Import order selected the wrong solver. | Load the 2D solver before importing the legacy transport path. This preserves frozen historical modules instead of renaming them. Test the command in a fresh process. |

## Requirements that remain open

- Complete same-isotope inelastic-isomer production and its neutron-feedback sensitivity, especially the unavailable tungsten states.
- Independent nuclear-data and shutdown-dose benchmark agreement for this activation path.
- Precise historical analogue controls; new angular proposals still share the bounded weight-window method.
- Finite charged-decay-particle ranges and deposition at material boundaries.
- Measured LiT properties, target contact, beam profile, and coolant-channel geometry.
- Source and material feedback, failure limits, and actual device validation.
- Human assessment of the tutorial work. Automated tests cannot establish a learner's graduate-level understanding.

Do not transfer this 15-second scenario directly to months of irradiation or long cooling histories.

The [study protocol](../../requirements/studies/S-02-CURRENT-INVENTORY.md),
[photon protocol](../../requirements/studies/S-02-CURRENT-DECAY-PHOTONS.md), and
[thermal protocol](../../requirements/studies/S-02-CURRENT-DELAY-THERMAL.md) define the numerical checks.
The [OpenMC decay-source guide](https://docs.openmc.org/en/stable/usersguide/decay_sources.html) describes the transport–inventory–photon sequence.
The [lesson](../../UNDERSTANDING-MASS-SPINNER-07.md#current-target-inventory) connects these results to derivations and assessment exercises.

## Verification and restart

The [verification receipt](verification.json) lists exact commands and results.
Scientific tests, lesson tests, eight desktop/phone checks, all required typechecks, lint, build, and site checks pass.
The build retains its chunk-size warning. It does not fail.
The [failure receipt](failures-and-provenance.json) preserves rejected stages, data-download failures, and matching historical source snapshots.
Raw statepoints and compressed histories stay under `output/`; compact audited evidence is committed with this report.

Use the existing native environment and retained data paths from the receipts.
Keep `OPENBLAS_NUM_THREADS=1` and `OMP_NUM_THREADS=1`.
Run `audit_current_study.py` with a new output directory to reproduce the final audit.
It checks current source, raw-statepoint identity, inventory hashes, photon balance, and full-history thermal refinement.
The audit requires the retained local raw artifacts. The compact receipt alone cannot rerun native physics.

Next, test same-isotope inelastic-isomer sensitivity with explicit missing-reactivity assumptions.
Keep this separate from the completed residual-branch envelope.
Then reproduce a published shutdown-dose benchmark with reserved measurements before changing data selection.
Do not weaken a numerical criterion or infer missing cross sections from a successful decay calculation.
