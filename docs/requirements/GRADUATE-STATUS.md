# Graduate project status and evidence record

**Date:** 1 December 2026, Pacific time.\
**Status:** Baseline recorded; graduate-project acceptance remains open.

Use [the requirements](GRADUATE-PROJECT.md) as the acceptance definition.
This record tracks the requirements; it does not change existing physical gates.
No study has received a complete graduate-requirement review.
The table therefore keeps each common requirement open, including requirements with useful existing evidence.

## Current study priority

The [isomer and charged-decay study](../reviews/graduate-isomer-electron-20261201/README.md) corrects a missing-evaluation coverage error.
Empty reaction lists hid missing neutron data. The earlier listed-channel gate is not a complete-state coverage result.
All eight expanded isomer cases finish. Their known-decay heating sensitivities remain conditional on suppressed missing neutron channels.
The steel event bound fails the 1e-9 criterion even with an assumed one-barn cap.
All twelve tritium stopping hypotheses pass quadrature checks for both backings.
The nominal model deposits about 12.86 µW of 25.02 µW emitted tritium power in the target.
The result uses the actual low-density scenario film and a LiH stopping proxy, not measured solid LiT properties.
The fixed-operator concentrated temperature sensitivity changes by about 0.1381% for steel and remains near 1e-5 K.
This is linear scaling of the retained converged response, not a fresh thermal solve or physical acceptance.
Tutorial 7 now tests missing-state coverage, deposition, and the difference between numerical and physical evidence.
Missing neutron data, scattering, non-tritium charged transport, shutdown-dose measurements, and human assessment remain open.

The [process decision follow-up](../reviews/graduate-study-completion-20261130/README.md) connects product to charge-replacement, slip, and boundary-energy accounts.
All 36 separator rows and twelve final product comparisons pass their declared numerical checks.
The external electron supply remains explicit; a conditional power minimum does not establish a valid discharge.
The film-capacity sensitivity retains its initial failures; all four declared extensions pass, with worst difference 0.0404531 K.
Its conservative prompt-nuclear bounds overlap across backings when lower film capacities are admitted.
Thus the earlier combined-heating ranking is conditional on the earlier material assumptions.
A magnesium experiment supplies a limited post-hoc mass-scaling comparison, not a held-out lithium validation.
Tutorials 4 and 7 and the existing submission form include the new derivations and unseen calculations.
Actual learner performance, independent human review, and complete physical closure remain open.

The [strict target follow-up](../reviews/graduate-strict-target-20261130/README.md) completes all 18 admitted input cases and all 36 levels.
The worst full-history difference is 0.0298513 K, below the unchanged 0.05 K criterion.
All energy checks pass; the eight coolant-domain exclusions remain unchanged.
The passive-model prompt bound leaves the declared backing ranges separate.
These results do not establish physical operating limits.
The new film density/capacity consistency check and the [original activation-data audit](../reviews/graduate-activation-data-20261130/README.md) identify physical priorities before more numerical refinement.
Two original tungsten production sums fail closure; old activation spectra do not match the current beam and geometry.
Current inventories for both backings, complete delayed heat, consistent film properties, and physical validation remain open.

The [stationary charge/power study](../reviews/graduate-stationary-compatibility-20261130/README.md) checks compatibility before further discharge coupling.
Its 540 rows pass numerical checks; 48 of 180 input combinations have bracketed stationary roots in the declared interval.
All bracketed charge ceilings are below the former 1% assumption.
The retained all-transfer drag law then demands extreme slip; 21 of 48 cases require a rim speed at or above light speed.
These failures reject combined assumptions, not real separator designs.
The [individual requirement review](GRADUATE-REVIEW-20261130.md) records partial evidence and remaining requirements for both studies.
The fresh target audit passes; the fresh public replay retains zero all-point optical matches.
Human review, actual learner evidence, full physical closure, and final graduate acceptance remain open.


The [end-loss and drag-heat study](../reviews/graduate-end-loss-20261130/README.md) adds electron escape energy and gas thermal feedback.
At the reference 1% ion fraction, all six assumed one-second lifetime cases fail the new charge/electron power floor.
The 144 analytic wall rows pass independent flux-moment checks.
The 45 thermal rows conserve energy; three initial cooled high-current time comparisons fail.
The nine-row follow-up passes all six separate spatial and time comparisons without changing acceptance limits.
The original 30-row thermal campaign remains byte-identical.
These conditional results do not close the electron distribution, charge/current relation, axial transport, or experimental validation.

The [current-driven study](../reviews/graduate-current-drive-20261130/README.md) now changes torque and neutral product with current.
Its first 100 runs conserve the declared quantities; 29 of 40 initial refinement comparisons pass.
Only two high-current no-wall scenarios pass the necessary integrated birth-energy test.
Both candidates now pass separate final time and spatial checks through the bounded follow-up campaigns.
The longer-residence case requires 65,536 time steps; its earlier time and combined-comparison failures remain retained.
Charge and thermal closure remain open. No app admission follows from these tests.

The [separator research protocol](studies/S-01-RESEARCH.md) now defines competing explanations and decision gates.
The [power-port replay](../reviews/graduate-separator-port-20261130/README.md) preserves all 4,860 charge-demand rows.
At the finest grid, zero cases pass the original resistive supply test; 45 remain unresolved under a generous slip-heat return assumption.
Terminal input cannot be counted again after its mechanical work is accounted for.
This is a bounded account check, not discharge closure, novelty, or whole-study acceptance.

The original objective is graduate-level understanding of Marathon's processes.
Prioritize the end-to-end separator account, then the target transport, heating, and operating-limit comparison for both backings.
The [process study](../reviews/graduate-process-studies-20261130/README.md) reports delivered composition, recovery, throughput, drive balances, and a partial electrical account.
Its 165 rows and 66 final refinement comparisons pass declared numerical checks.
Tutorials 4 and 7 now include derivations, investigations, prediction questions, and assessment criteria.
The target account verifies retained input, case, and thermal hashes for both backings before deriving fixed-forcing sensitivity screens.
These assumed ranges are not measured uncertainty distributions. Whole-study physical acceptance and learner assessment remain open.

The [current 244-input solver replay](../reviews/graduate-three-level-native-20261130/GMRES-BUDGET-REPLAY-RESULT.md) is complete and preserved after independent verification.
The prepared eighteen-input follow-up is deferred. The candidate remains unadopted.
Pursue deeper solver work when its error can change a stated process conclusion.
Keep discharge closure, wall loss, source/material uncertainty, deep steel sampling, failure properties, and activation completeness visible.

## Current radiation component status

This table gives the latest completed evidence for the radiation work.
The later component history retains earlier failures and progress statements;
its references to a study running describe that stage, not the current state.
These are bounded component results. They do not close a whole S-01 requirement
or change the graduate-project acceptance decision.

| Component | Current result | Remaining qualification |
| --- | --- | --- |
| Synthetic two-level slab | All sixteen cases meet the declared resolution checks: twelve in the [logarithmic study](../reviews/graduate-two-level-log-mesh-20261130/README.md), four in the [2048-cell follow-up](../reviews/graduate-two-level-log-fine-20261130/README.md). | Real rates, geometry, discharge coupling, and physical validation. |
| Synthetic three-level analytic reference | [Fixed continuation](../reviews/graduate-three-level-reference-20261130/README.md): sixteen requested cases and 108 intermediate solves pass. Initial unrestricted and bounded failures remain retained. | Spatial convergence, uniqueness, time stability, and physical applicability. |
| Native transfer at fixed populations | [Higher-order comparison](../reviews/graduate-three-level-formal-20261130/README.md): 144/144 calls pass; initial and intermediate failures remain retained. | A fixed-population check alone cannot qualify a coupled solve. |
| Native coupled populations | [Independent comparison](../reviews/graduate-three-level-native-20261130/README.md): 108 native steps and sixteen requested comparisons pass. | Multilevel spatial convergence and physical applicability. |
| Native coupled quadrature | [Eight-cell refinement](../reviews/graduate-three-level-native-20261130/quadrature-summary.json): sixteen cases and 48 re-solves pass. | Final-grid quadrature must also be checked during spatial refinement. |
| Two-level numerical compatibility | [Visibility change](../reviews/graduate-three-level-formal-20261130/compatibility-summary.json): all twenty outputs remain byte-identical. | Does not qualify a changed three-level mesh. |
| Three-level mesh extension | [Declared 8/16/32 study](../reviews/graduate-three-level-native-20261130/SPATIAL.md): implementation checks pass; [108/108 retained outputs remain byte-identical](../reviews/graduate-three-level-native-20261130/spatial-compatibility-summary.json). [Spatial campaign complete](../reviews/graduate-three-level-native-20261130/spatial-summary.json): 7/16 cases pass; all 64 solves pass balance and all sixteen final-grid quadrature checks pass. | Nine spatial failures require further refinement; physical applicability remains open. |
| Direct coupled fields | [108 baseline comparisons and 64 spatial comparisons](../reviews/graduate-three-level-native-20261130/DIRECT-COUPLED.md) pass. Frequency-node reuse and the larger-mesh executable each preserve all 172 retained outputs byte for byte. | Agreement preserves the nine original spatial failures; no physical or app admission. |
| Full-solver performance | [28 paired calls](../reviews/graduate-three-level-native-20261130/direct-paired-summary.json) pass correctness checks. Original direct/dense median speed ratios are 1.45–1.53; median peak RSS is slightly lower. | Local concurrent-work measurements; these ratios do not measure the newer frequency-node reuse change. |
| Finer multilevel mesh | [Completed nine-case 64/128 study](../reviews/graduate-three-level-native-20261130/FINE-RESULT.md): 36/36 solves pass balance; all final-grid quadrature checks pass; 0/9 cases pass all spatial criteria. Raw and source identities verified. | All nine spatial failures remain open; the seven prior passes keep their original bounded evidence. |
| Analytic Jacobian candidate | [Derivative follow-up and 208 retained-input comparisons](../reviews/graduate-three-level-native-20261130/JACOBIAN-IMPLEMENTATION.md) pass. The original finite-difference reference failure remains retained. | Paired speed/memory evidence and further spatial refinement; default solver unchanged. |
| Compact analytic Jacobian | [All 208 retained-input comparisons](../reviews/graduate-three-level-native-20261130/JACOBIAN-COMPACT.md) pass after direct balance-derivative accumulation. | Paired 28-call measurements pass: median RSS falls about 38%; timing is mixed. Complete central/analytic comparison and further spatial refinement; default solver unchanged. |
| 256/512-cell preparation | [Larger-domain implementation and 208-input replay](../reviews/graduate-three-level-native-20261130/FINER-SPATIAL.md) pass. Native tests cover actual low-depth solves at both sizes. | [Completed 256/512 study](../reviews/graduate-three-level-native-20261130/FINER-RESULT.md): 4/9 cases pass spatial criteria; all 36 balance and eighteen quadrature checks pass. Five spatial failures and physical applicability remain open. |
| Radiation learning | [Solver-balance exercise](../reviews/graduate-solver-lesson-20261130/README.md) and [agreement/resolution lesson](../reviews/graduate-agreement-lesson-20261130/README.md): four renderer tests and eight desktop/phone checks pass. | Actual independent learner assessment and named scientific review. |
| Block-preconditioned population solver | [All 244 retained-input comparisons](../reviews/graduate-three-level-native-20261130/PRECONDITIONED-GMRES.md) pass. [All 56 paired measurements](../reviews/graduate-three-level-native-20261130/PRECONDITIONED-BENCHMARK.md) pass independent verification. At 512 cells, median peak RSS falls about 87%; elapsed time rises by factors of 1.34–1.65. | Five unresolved spatial cases and physical applicability. Larger-grid performance remains unmeasured. Default solver and app admission remain unchanged. |

**App radiation-loss admission remains closed.** These synthetic studies do not
supply a measured neutral profile, complete atomic model, self-consistent electron
energy or charge closure, or validated cylindrical device calculation.
S-02 shielding/sampling and S-03 material-inference requirements also remain open.

The [1024/2048-cell extension](../reviews/graduate-three-level-native-20261130/EXTENDED-SPATIAL.md) passes all 244 retained-input comparisons after independent verification.
The [completed spatial campaign](../reviews/graduate-three-level-native-20261130/EXTENDED-RESULT.md) passes three of five cases after independent verification.
Seventeen of eighteen attempted solves pass balance checks; all eight final-grid quadrature checks pass.
One local population failure and one GMRES iteration-limit failure remain open.
The original sixteen-case set now has fourteen bounded passes across different mesh ranges.
Physical validation and app radiation-loss admission remain closed.

## Common requirements

Each study cell is a separate acceptance entry.
Replace an open status only after recording the applicable evidence and review fields below.

| Requirement | S-01: separation | S-02: target assembly | S-03: SiC transport |
| --- | --- | --- | --- |
| G-01: question and observable | open | open | open |
| G-02: physical derivation | open | open | open |
| G-03: regime and approximations | open | open | open |
| G-04: numerical method | open | open | open |
| G-05: verification and resolution | open | open | open |
| G-06: independent comparison | open | open | open |
| G-07: uncertainty | open | open | open |
| G-08: sensitivity and identifiability | open | open | open |
| G-09: reproducibility | open | open | open |
| G-10: graduate learning sequence | open | open | open |
| G-11: learner assessment | open | open | open |
| G-12: independent human review | open | open | open |

For each changed entry, record:

- Requirement ID and study ID.
- Status and exact model revision.
- Evidence path, command where applicable, and applicable operating range.
- Reviewer identity and review date.
- Remaining gap and the reason for the status decision.

Keep previous evidence and explain why a later revision supersedes it.
A source change requires a review of the evidence affected by that change.

## Study-specific deliverables

Every numbered deliverable is open pending an applicability and evidence review.
This does not mean that no relevant implementation exists.

| Study | Required deliverables | Existing evidence to assess | Principal unresolved requirements |
| --- | --- | --- | --- |
| S-01 | S-01.01 through S-01.09 | Orbit/formulary comparisons, collision studies, current/gas models, tutorials, and [external reference report](../EXTERNAL-REFERENCE-RESULTS-V11.md). | Closed discharge assumptions, finite-time transport evidence, extraction/throughput, applicable observations, uncertainty, and human review. |
| S-02 | S-02.01 through S-02.11 | Both backing cases, thermal/structural models, benchmark studies, and [physical acceptance record](../../output/pause-20261129/physical-acceptance.json). | Deep transport sampling, shielding discrepancy, applicable properties/supports, activation completeness, and human review. Delivered-source numerical checks pass only within the recorded target scope. |
| S-03 | S-03.01 through S-03.09 | Raw perfect/vacancy runs, source inventory, transport protocols, and [Antares audit](../ANTARES-COMPLETION-AUDIT.md). | Independent inference, finite-size/bulk discrepancy, preparation controls, estimator evidence, and human review. |

Create an individual evidence entry for each numbered deliverable before marking it accepted.
Do not use one broad passing report to close all deliverables without inspection.

## Work package queue

| Package | Status | Next reviewable result |
| --- | --- | --- |
| WP-01 | open | Three study protocols with observables, parameter ranges, comparison sources, acceptance budgets, and populated evidence entries. |
| WP-02 | in progress; radial/time target checks pass | Existing numerical and benchmark failures explained or closed against unchanged criteria. |
| WP-03 | in progress; numerical charge/energy pilot passes; thermalization remains open | Bounded discharge/neutral closure and matched electrical/rotation comparison. |
| WP-04 | in progress; neutral open-inventory, momentum, and thermal references pass | Conserved extraction calculation and purity–recovery–throughput comparison. |
| WP-05 | open | Qualified or bounded target input, feedback, support, and activation assumptions. |
| WP-06 | open | Supported SiC inference with independent sampling and finite-size/estimator assessment. |
| WP-07 | open | Integrated graduate derivations, investigations, and actual learner-assessment evidence. |
| WP-08 | open | Requirement-by-requirement reproduction and named human review. |

The three draft protocols and the [evidence inventory](GRADUATE-EVIDENCE.md) now exist.
WP-01 remains open until their ranges, budgets, and evidence applicability receive review.
The [finer delivered-target campaign](../reviews/graduate-target-20261129/README.md) passes its radial/time criterion for all four cases.
The [depth, source-sampling, and coolant follow-up](../reviews/graduate-resolution-20261129/README.md) passes its separate temperature checks.
The [joint and source-tolerance campaign](../reviews/graduate-joint-20261129/README.md) passes for both backings within its declared scope.
The same report records passing independent fixed-composition deposition-integration checks.
Nuclear transport deposition, structural, benchmark, and physical applicability checks remain open.
Continue WP-02 and the S-01 physical closure work in the stated dependency order.
Use separate, bounded changes and preserve all failed evidence.

## Current scientific priorities

The formal acceptance entries above remain open pending their individual evidence reviews.
Passing a component check does not close a whole study.

1. **S-02 transport sampling:** the [balanced-library forward study](../reviews/graduate-steel-candidate-forward-20261130/README.md) still fails its block and seed screens. The [flux-origin audit](../reviews/graduate-steel-flux-origin-20261130/README.md) traces one detector event to a rare source-connected ray and subsequent scattering-source updates. It verifies the selected arithmetic; it does not establish a native defect or explain every discrepancy. The [fourfold ray study](../reviews/graduate-steel-ray-refinement-20261130/README.md) is complete and fails: 0/20 and 1/20 block checks pass, with 0/20 seed checks passing. The [native point-source mapping audit](../reviews/graduate-steel-point-mapping-20261130/README.md) verifies finite source support in void cell 10; the [local source-mesh preparation](../reviews/graduate-steel-source-spatial-20261130/README.md) passes for three widths with 505 other cell assignments unchanged. The [coverage study](../reviews/graduate-steel-source-coverage-20261130/README.md) records zero source track in 38/70 and 39/70 active iterations at h=0.25 cm. Source spatial convergence remains open. Keep app integration closed.
2. **S-01 applicable collision data:** the [acquisition plan](studies/S-01-ELECTRON-DATA-ACQUISITION.md) records the retained 0.05–15 eV elastic window and a wider acquisition target. The [local OPEN-ADAS inventory](../reviews/graduate-lithium-adas-20261130/README.md) supplies temperature-rate metadata, not the missing elastic momentum-transfer cross sections. Its terms restrict redistribution and app incorporation. Do not extend the current elastic table with an assumed constant tail.
3. **S-01 engineering performance:** discharge closure, extraction, purity, recovery, throughput, and power require a linked physical assessment. Conditional conservation and numerical checks do not establish measured device performance.
4. **S-02 lifetime and S-03 transport:** retain the open support, property, activation, finite-size, preparation, and estimator requirements. More detailed models require applicable inputs and independent comparisons.
5. **Learning and review:** the [source-iteration lesson review](../reviews/graduate-rare-path-lesson-20261130/README.md) records tutorial and browser checks. These checks do not establish learner mastery or named independent scientific review.

The highest-value next acceptance result is a bounded, independently compared separator or target prediction with its numerical and physical uncertainty stated.
A postdoctoral research claim also requires a new result; model complexity alone does not establish novelty.

The [separate approximate-importance study](../reviews/graduate-steel-approximate-importance-20261130/README.md) is complete.
Both CE seeds completed, but 0/19 detector pairs passed the unchanged precision screen.
The native XML reader rejected zero cutoff; the supported HDF5 path retained that control without an executable change.
The audit verifies unchanged physical sources and window bounds.
This negative result does not close forward convergence, source spatial convergence, or physical benchmark requirements.
Keep app integration closed.

The [coupled reaction and heavy thermal reference](../reviews/graduate-reaction-thermal-20261130/README.md) passes 96 declared rows.
It includes changing electron inventory and opposite elastic energy transfers.
Independent time integration and unchanged legacy outputs support numerical correctness.
Physical discharge applicability, missing channels, electrical closure, and app admission remain open.

The [electrical power regime screen](../reviews/graduate-electrical-power-regime-20261130/README.md) completes 36 independent numerical comparisons.
All combinations exceed unit first-harmonic amplitude within the supplied window at their calculated power-balancing fields.
This pointwise failure prevents qualification of that linear approximation; it does not quantify real device power error.
Complete collision coverage and justified distribution response remain prerequisites for physical electrical coupling.

The [electrical exposure diagnostic](../reviews/graduate-electrical-exposure-20261130/README.md) passes 108 numerical rows.
In all 36 retained cases, energies with a negative first-order angular distribution supply most of the finite-window dissipative response.
This establishes substantial contribution within the conditional integral, not real device error or distribution validity.
Electrical closure and app admission remain open.

The [finite-force fixed-bath velocity control](../reviews/graduate-finite-force-20261130/README.md) passes all sixteen discrete-ledger checks and four finest-grid accuracy assessments.
Three coarse weak-force energy failures remain retained.
It verifies positive velocity advection against analytic characteristics and moments, not a nonlinear Boltzmann or lithium collision model.
Magnetic response, complete applicable collision data, reacting energy/charge closure, electrical boundaries, and physical admission remain open.

The [wider OPM source inventory](../reviews/graduate-lithium-opm-inventory-20261130/README.md) acquires a separate 5 eV–100 keV momentum-transfer candidate.
Its total-column definition conflicts with the paper's stated physical total and is not admitted.
The candidate does not replace the original finite-window table or close the low-energy and inelastic-data requirements.

## Graduate acceptance decision

**Decision:** Not accepted; required evidence reviews and learner assessments remain incomplete.

The criteria and this tracking record now exist.
Their existence does not establish graduate-level fidelity or completion of the studies.
The historical [cleanup review](../reviews/pause-20261129/README.md) establishes software and learning-flow checks within its recorded scope.
It does not substitute for the new graduate acceptance review.

## Component study history

The following entries preserve results and decisions at successive stages.
Use the current component table above for the latest radiation state.
Earlier failed cases remain evidence; later results do not erase them.

The [native ELSEPA reproduction](../reviews/graduate-lithium-elsepa-20261130/README.md) acquires and compiles the official 2020 source locally.
Five supplied mercury integrated values reproduce exactly at printed precision.
Seven completed lithium cases pass all 28 declared candidate channel comparisons under LDA-I.
The remaining cases are pending after a preserved process timeout and a separate continuation.
The native total check fails beyond printed precision and requires assessment of its two elastic numerical estimates.
Same-method reproduction and low-energy source warnings do not establish independent physical validation or app admission.

The native ELSEPA follow-up is complete: fourteen cases and all 221 extracted vendor files pass the source audit.
LDA-I reproduces all 28 candidate channel values; LDA-II reproduces none under the other fixed settings.
All fourteen original native total screens remain failed.
A separate decimal audit passes 70 identities and explains those residuals through partial-wave versus tabulated elastic estimates.
This supports numerical provenance, not experimental accuracy or model selection.
No native run remains active; independent physical comparison and collision-set admission remain open.

The [inelastic source review](../reviews/graduate-lithium-inelastic-source-20261130/README.md) verifies that the acquired institutional excerpt omits the coefficient tables.
A full author copy is readable through the research reader, but direct local download returns HTTP 403.
The existing ADAS rates remain distinct from energy-resolved cross sections.
A prospective nine-state detailed-balance protocol is recorded; implementation and physical admission remain open.

The [closed lithium population check](../reviews/graduate-lithium-inelastic-source-20261130/POPULATION-RESULTS.md) passes five native nodes and 36 pairs.
Rust, independent SciPy assembly, and analytic equilibrium agree within the prospective criteria.
Absolute rates, radiation, open charge inventory, discharge applicability, and app admission remain open.

The [absolute population rate conversion](../reviews/graduate-lithium-inelastic-source-20261130/ABSOLUTE-RATE-RESULTS.md) passes six synthetic integral comparisons.
This verifies the conversion scale within its rounded coefficient budget, not the physical accuracy of lithium rates.

The [conditional photon-escape population study](../reviews/graduate-lithium-inelastic-source-20261130/RADIATION-RESULTS.md) passes 25 temperature-density cases.
Independent population and energy ledgers agree; five collision-only outputs remain byte-identical.
Opacity, ionization, recombination, electron-energy feedback, applicable rate accuracy, and app admission remain open.

The [resonance absorption screen](../reviews/graduate-lithium-opacity-20261130/README.md) passes six public-reference component cases.
The retained resonance coefficient and collapsed energy pass their source-consistency budgets.
Actual neutral columns, radiation transport, underlying reference independence, and device optical thinness remain open.

The [rotor resonance-column assessment](../reviews/graduate-lithium-column-20261130/README.md) checks 54 declared uniform-reference cases.
Column arithmetic passes; 45 cases fail the optical-depth 0.1 screen and nine meet the heavy-doublet bound.
At default pressure and temperature, both reference sightlines fail even at heavy-neutral ground-state fraction 1e-6.
Photon escape, real neutral profiles, state populations, thermodynamic applicability, and quantitative radiation-loss admission remain open.

The [fixed-source slab transport study](../reviews/graduate-lithium-transfer-20261130/README.md) passes 22 final cases after a grazing-ray quadrature correction.
The initial three failed cases remain preserved, and independent angular and frequency refinements pass unchanged criteria.
This is first-flight transport only; re-emission, coupled populations, cylindrical geometry, and radiation-loss app admission remain open.

The [coupled two-level radiation study](../reviews/graduate-two-level-radiation-20261130/README.md) adds absorption, re-emission, stimulated emission, and population-dependent opacity.
All 16 cases pass independent population and energy checks, but eight high-opacity cases fail spatial resolution criteria.
Angular and frequency refinement pass; high-opacity spatial qualification, multilevel extension, physical applicability, and app admission remain open.

The [surface-focused two-level assessment](../reviews/graduate-two-level-mesh-20261130/README.md) completes all 16 declared cases.
All pass independent population, nonlinear residual, and energy criteria; nine pass all resolution checks.
Seven high-opacity cases still fail spatial criteria, while angular and frequency checks pass.
All 96 historical uniform outputs remain byte-identical, and 160 new raw outputs are retained.
Further spatial qualification, multilevel extension, physical applicability, and app admission remain open.

The [radiation conditioning audit](../reviews/graduate-radiation-conditioning-20261130/README.md) reconstructs the exact fixed-bath population-to-flux identity for all 16 retained surface-grid cases.
It explains how population refinement can pass while relative net cooling fails.
This is a diagnostic of sensitivity, not a new spatial acceptance result or physical validation.

The [fine fourth-power mesh study](../reviews/graduate-two-level-fine-mesh-20261130/README.md) completes 35 native calls for the seven unresolved cases.
All seven pass source residual and energy criteria; four pass all resolution checks, while three retain spatial failures.
All repeated 256-cell outputs remain byte-identical; the retained manifest and source identity are verified.
The declared logarithmic reference-depth mesh is the next numerical comparison. App admission remains closed.

The [logarithmic slab mesh study](../reviews/graduate-two-level-log-mesh-20261130/README.md) completes all 16 declared cases.
All independent population, source residual, and energy criteria pass; twelve cases pass resolution and four retain spatial failures.
All angular and frequency checks pass. All 112 raw identities and the manifest are verified.
The mesh change does not close spatial qualification, multilevel physics, physical validation, or app admission.

The [prescribed-radiation population study](../reviews/graduate-prescribed-radiation-20261130/README.md) adds absorption and stimulated emission to the existing multilevel generator.
All 39 synthetic cases pass analytic, independent assembly, and declared energy checks; the nine equal-bath cases match Boltzmann equilibrium.
All 25 earlier radiation and five collision-only outputs remain byte-identical.
This verifies prescribed-field rate terms, not self-consistent radiation, escaping power, physical discharge applicability, or app admission.

The [occupation lesson review](../reviews/graduate-occupation-lesson-20261130/README.md) links the prescribed-radiation study to Tutorial 3.
It adds a rate-balance derivation, limiting cases, prediction questions, and published evidence.
Both renderer tests and four desktop/phone checks pass. These checks do not establish learner mastery or physical radiation-loss admission.

The [three-level reference study](../reviews/graduate-three-level-reference-20261130/README.md) defines synthetic shared-population coupling across three nonoverlapping lines.
Its first unrestricted solve passes ten cases and fails six; the original source, manifest, and sixteen outputs are verified and retained.
The bounded follow-up is complete: fourteen cases pass and two fail residual/energy criteria despite optimizer termination. All sixteen raw hashes and the bounded source identity are verified. A fixed optical-depth continuation protocol is declared before its calculation. Six analytic/domain/regression controls pass, but complete reference acceptance is not established.
The separate 2048-cell two-level study is complete: all four previously unresolved cases pass the unchanged spatial, angular, frequency, residual, and energy criteria. All twenty calls, 41 raw identities, repeated outputs, and recorded source identities are verified. This closes those bounded refinement failures, not physical radiation-loss validation.
Native multilevel agreement, spatial qualification, physical validation, and app admission remain open.


The [fixed three-level continuation](../reviews/graduate-three-level-reference-20261130/README.md)
is complete: all sixteen requested cases and all 108 intermediate solves pass
unchanged residual, population, parameter-bound, and energy criteria.
All raw-output hashes, the manifest, and all recorded source identities are verified.
The unrestricted and bounded failures remain retained. This resolves the reference
starting-state failures, not uniqueness, time stability, native agreement, spatial
qualification, real discharge applicability, or app admission.
The [solver-balance lesson](../reviews/graduate-solver-lesson-20261130/README.md)
adds the corresponding derivation and prediction exercise to Tutorial 3; three
renderer tests and six desktop/phone checks pass. Learner assessment remains open.


The [native fixed-population transfer comparison](../reviews/graduate-three-level-formal-20261130/README.md)
retains initial 119/144 and intermediate 142/144 outcomes. The separately declared
higher-order confirmation passes all 144 calls against the independent analytic
reference and separate angular/frequency refinements at unchanged 1e-6 budgets.
All 576 follow-up input/output identities and recorded source/reference identities
are verified; 288 earlier outputs remain byte-identical. Three focused tests pass.
This resolves the fixed-population angular-resolution discrepancy only. The
native coupled population solver, multilevel spatial convergence, physical
validation, and app admission remain open. Two-level output compatibility is
still running and cannot yet be claimed complete.


The [coupled native three-level study](../reviews/graduate-three-level-native-20261130/README.md)
completes all 108 continuation steps and sixteen independent requested comparisons
with unchanged criteria. Maximum population difference is 5.95973e-10 and maximum
relative escaped-power difference is 2.67786e-10. All 325 raw identities, sixteen
reference identities, six source identities, and executable hash are verified.
Peak native RSS is 1.84 MiB. The declared coupled quadrature study is now running.
Multilevel spatial convergence, real rate applicability, electron/charge feedback,
physical validation, and app admission remain open.


The [coupled native quadrature study](../reviews/graduate-three-level-native-20261130/README.md)
completes all sixteen cases and 48 re-solves with unchanged criteria. All angular,
frequency, combined, native residual, and energy comparisons pass. All 145 raw
identities, source/executable identities, and baseline identities are verified.
Maximum population change is 5.94122e-10 and maximum relative escaped-power
change is 7.41344e-10. The declared spatial-refinement study remains next;
these eight-cell results do not close spatial or physical qualification.


The [two-level visibility compatibility campaign](../reviews/graduate-three-level-formal-20261130/README.md)
is complete: all twenty retained fine-grid outputs remain byte-identical under
the rebuilt executable. All output hashes, direct byte comparisons, the manifest,
and executable identity are verified. The separate three-level 8/16/32 mesh
campaign is active, beginning with its own 108-input compatibility gate. Its
spatial outcome remains pending. No app integration is admitted by these results.

## Decision-study follow-up, 30 November 2026

See the [integrated report](../reviews/graduate-decision-closure-20261130/README.md) and [assessment packet](studies/MARATHON-ASSESSMENT.md).
The separator now has an independently checked integrated charge diagnostic and a demonstrated parameter-identifiability limit.
The tested conditional electron-supply account is rejected; this is not a solved device discharge.
The public-data replay retains experimental disagreements without refitting.
The target has 18 consistent-forcing joint scenarios with numerical checks and eight explicit coolant-domain exclusions.
Its current ranking applies only to the admitted assumed-input range and retained physical model.
The previous fixed-forcing sweep and initial rejected run remain preserved separately.
All common acceptance entries above retain their open status pending complete applicability review and actual learner/human evidence.


## Changed-capacity prompt response, 30 November 2026

The [matched-response study](../reviews/graduate-capacity-nuclear-response-20261130/README.md) recomputes prompt nuclear response for both backings and both film capacities.
All eight solves and four full-history comparisons pass unchanged energy and 0.005 K refinement criteria.
The largest response-history difference is 2.064e-7 K.
Added maxima stay below 0.000762 K for copper and 0.001246 K for steel.
Conditional combined brackets remain separate across the two tested capacity hypotheses.
This resolves the loose no-conduction-bound obstruction under the retained model; it does not establish measured material properties or safe operation.
Tutorial 7 and the independent assessment add the derivation, prediction, and interpretation tasks.
Current-source activation spectra, complete reaction paths, delayed deposition, physical validation, and actual human assessment remain open.


## Current-source activation spectra, 30 November 2026

The [current-source study](../reviews/graduate-current-activation-spectra-20261130/README.md) completes sixteen transport runs for both backings.
All region-to-target integrals pass. Weighted-source strengths, fields, and angular moments pass independent checks.
Worst local total-flux relative error falls from about 75% to 1.37%.
Rare capture errors still reach 26.7% for copper and 16.3% for steel; overall diagnostic acceptance remains open.
Two coarse weighted-versus-analogue controls fail unchanged comparison criteria.
Uncertainty-aware group-fold comparisons pass, but a local capture difference reaches 29.8%; accurate complete activation rates are not established.
The absolute reaction budget prioritizes backing product and decay paths without treating reaction counts as deposited heat.
Tutorial 7 and the assessment connect normalization, source weighting, rate precision, inventory, and deposited-energy limits.
Complete activation paths, evaluated-data conflicts, delayed deposition, physical validation, and actual human assessment remain open.


## Current-source reaction response, 30 November 2026

The [continuous-response study](../reviews/graduate-activation-response-20261130/README.md) closes the declared initial-material numerical gates for both backings.
All eight window precision gates, twelve response checks, and twelve seed, mapping, and analogue comparisons pass.
Worst local reaction errors are below 8.8% for both backings; worst local flux errors stay below 2.5%.
The old grouped fold, failed precision stages, MPI failures, and rejected restart test remain preserved.
Fresh transport resolves the two copper failures without changing thresholds or increasing particles per batch.
The analogue controls remain noisy; their compatibility does not establish a small physical bias.
Continuous-response consistency uses shared evaluated data and does not provide independent nuclear-data validation.
The absolute budget keeps reaction counts separate from actual delayed heating.
Tutorial 7 and the submission add derivation, prediction, and interpretation tasks.
Complete products, daughter paths, intrinsic activity, delayed deposition, physical validation, and actual human assessment remain open.
Physical qualification and live app admission remain false.

## Current-target inventory and delayed response, 30 November 2026

The [current-target study](../reviews/graduate-current-inventory-20261130/README.md) now follows both backings through inventory, emission, and deposition.
Four independent-proposal neutron cases pass all local precision gates and ten compatibility comparisons.
Native isotope reactions replace initial-material group folds. Generated-product rates retain two energy-grid controls.
The current inventory includes intrinsic tritium, spatial fusion consumption, depletion, and daughter production.
A separate Fe53_m1 evaluation resolves the identified residual-branch coverage failure in steel.
The largest retained conditional unsupported-path bound is 8.81e-10, below the declared 1e-9 criterion.
Ten photon runs pass energy balance and six compatibility comparisons.
Twenty-four thermal solves test both backings, both film capacities, two deposition hypotheses, and three resolutions.
All eight full-history thermal refinements pass the 0.005 K limit.
The largest conditional delayed increment is about 1.24e-5 K.
Tutorial 7 adds the inventory derivation, energy account, prediction, calculation, and assessment criteria.
Same-isotope inelastic-isomer completeness, charged ranges, independent activation validation, measured properties, and human assessment remain open.
These results apply to the retained ten-second irradiation and five-second cooling history.
Physical qualification and live app admission remain false.
