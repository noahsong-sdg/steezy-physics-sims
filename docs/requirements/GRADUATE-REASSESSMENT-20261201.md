# Graduate project reassessment

Date: 1 December 2026, Pacific time.
Reviewed scientific and teaching revision: `2ed8f512`.
Review type: automated source, evidence, and learning-path review. No independent human acceptance is claimed.

## Main finding

The project contains substantial graduate-level material and some research-level numerical investigations.
It does not yet form a complete, defended graduate study of Marathon's separator and beam target.
The main deficit is a coherent physical argument from assumptions through observations to a decision.
More solver detail alone will not close that deficit.

This assessment concerns learning depth and bounded scientific studies.
It does not require a complete nuclear power plant or access to Marathon's private design.
Graduate learning completion, numerical qualification, experimental validation, and hardware approval need separate decisions.
A well-supported negative conclusion can complete a graduate investigation.
An unexplained operating prediction cannot.

The existing [requirements](GRADUATE-PROJECT.md) remain in force.
This memo recommends priorities. It does not mark requirements accepted or change physical admission gates.
The separate SiC study remains in the formal project requirements; this memo concentrates on the user's Marathon objective.
Any formal change to that scope needs an explicit decision.

## Evidence checked

I read the requirements, current status, individual requirement review, assessment, and blank submission form.
I traced the live centrifuge display to its transport state and separate collection/reference calculations.
I read the process completion, stationary compatibility, strict target, isomer, native scattering, and precision reports.
I inspected Tutorials 4 and 7 and their links to investigations and assessment tasks.
I checked the current machine-readable physical acceptance record.

Fresh read-only checks:

- `python3 scripts/check-project-evidence.py /tmp/graduate-reassessment-20261201-gates.json --require-complete` returned exit code 2.
- Recorded temperature convergence passed. Deep steel, OKTAVIAN, activation, and support gates failed. Materials, centrifuge validation, and human review were pending.
- Seven retained JSON artifact hashes matched the native scattering verification record.
- The precision record contains six native cases and twelve comparisons. Physical qualification and app integration remain false.

The gate checker reads retained evidence. It does not rerun transport or establish experimental validity.
The hash check establishes retained-file identity, not the correctness of every underlying scientific result.
This review did not rerun the full scientific campaigns or assess an actual learner.

## Depth and capability now

These levels are judgments about the inspected content, not academic accreditation.

| Area | Current depth | Principal limit |
| --- | --- | --- |
| Particle mechanics, rotating equilibrium, and conservation | Strong undergraduate foundation with selected graduate derivations and numerical checks | Equilibrium and conserved quantities do not establish a working discharge or delivered product. |
| Separator process accounting | Graduate-level conditional balances, tradeoffs, and negative compatibility results | Conductivity, collision rates, charge inventory, torque transfer, boundaries, and product delivery do not yet form one admitted physical model. |
| Kinetic, atomic, and radiation methods | Selected advanced graduate and research-level component investigations | Data applicability and transfer to the operating separator remain open. |
| Target transport and thermal response | Graduate-level conditional numerical studies for copper and stainless steel | Film properties, source delivery, contact, coolant geometry, and supports are not established hardware inputs. |
| Activation and electron transport | Advanced component studies with preserved failures and numerical controls | Missing channels, material accuracy, dose validation, and the new depth-to-thermal transfer remain open. |
| Structural operating limits and life | Conditional engineering models and teaching coverage | Physical mount, loads, material allowables, cycling, irradiation, and failure evidence remain insufficient. |
| Tutorials and assessment | Graduate tasks, derivations, evidence links, and answer criteria exist | Actual unseen learner work, independent reproduction, and a defended conclusion are absent. |

A professional would use the current project to examine mechanisms, check balances, and prioritize measurements.
The inspected evidence does not support using it to specify Marathon's throughput, electricity demand, safe target current, or component life.

## Highest-value gaps, in order

### 1. Complete one separator argument

The current process study calculates delivered purity, recovery, product rate, and a conditional power account.
The stationary study rejects important combinations of the earlier charge and transfer assumptions.
These negative results are useful. They do not supply a physically supported discharge state.
See the [process result](../reviews/graduate-study-completion-20261130/README.md) and [separator research protocol](studies/S-01-RESEARCH.md).

The next technical work should use one declared ion, electron, and neutral inventory.
Connect current and voltage ports, charge production/loss, electron energy, torque, ion-neutral slip, and extraction.
Include electrode and wall losses explicitly. Keep uncertain closures visible.
Recalculate product when the drive or inventory changes.
Do not attach charge demand to a neutral trajectory from different operating assumptions.

Start with the smallest global discharge and radial transport model that can test this compatibility.
Use applicable collision data and justify the electron distribution.
Assess charge exchange, neutral return, and surface losses where they can change product or power.
Assess timescales, collisionality, magnetization, and axial transport across the declared range.
Estimate whether an instability can grow during residence or operation.
Justify axisymmetry, rigid rotation, and temperature assumptions before interpreting their predictions.
A three-dimensional kinetic model is justified only if these tests identify a decision-relevant omitted process.

Completion evidence: one reproducible operating study with consistent mass, charge, momentum, and energy accounts.
Report purity, recovery, throughput, terminal power, and specific energy together.
Either defend an applicable regime or explain why the stated regime cannot support the proposed output.
Do not interpret rejection of our assumptions as rejection of Marathon's device.

### 2. Make a real independent comparison

The public optical and electrical disagreement remains important.
The magnesium mass-scaling check is a limited post-hoc comparison, not a held-out lithium test.
A backscatter database spread is a useful screen, not a matched measurement with resolved uncertainty.

Choose one accessible experiment with known source, geometry, diagnostic response, and operating conditions.
Calculate what its instrument measures. Compare against that observable rather than an internal model variable.
For example, a spectral line profile depends on sampling and emission weighting as well as rotation.
Separate fitted observations from a genuinely reserved condition before fitting.
Retain unsuccessful comparisons and plausible alternative explanations.

Completion evidence: a benchmark package with source data, extraction records, forward diagnostic model, residuals, and uncertainty.
If the needed conditions are unavailable, state the restricted component claim and design the missing experiment.
Private company data are needed for company-device validation, not for every graduate learning objective.

### 3. Establish a consistent target material and source model

The retained film density is about 0.01666 g/cm³ from column density and thickness.
That is not an established solid LiT property set.
Capacity sensitivities, stopping proxies, nuclear composition, and contact assumptions must describe one declared material hypothesis.
Marathon's public architecture describes a solid lithium-tritide target on a cooled substrate.
Our low-density scenario needs an explicit physical interpretation before transfer to that architecture.

Define separate, internally consistent material hypotheses where measurements are absent.
Keep composition, column, thickness, density, heat capacity, conductivity, stopping, and reaction inventories compatible.
Propagate their important joint uncertainties to neutron yield, peak temperature, gradients, and pulse limits for both backings.
Track beam footprint, energy-angle distribution, molecular/neutral fractions, and delivered current when relevant to those outputs.
Use measured data where available; label proxy data and assumed ranges separately.

Completion evidence: a source/material input record and a two-backing decision study whose conclusion survives the stated uncertainty.
A sensitivity envelope can also show that the material ranking remains unresolved.
Neither outcome establishes component survival.

### 4. Derive actual engineering limits for the declared assembly

Temperature convergence is valuable, but it is not an operating limit.
Define channel dimensions, flow, inlet state, pressure loss, contact area, and a physically meaningful mount.
Assess thermal expansion, stress redistribution, repeated pulses, and the relevant failure mechanism.
Assess film loss, tritium release, and target-composition changes where they affect yield or pulse life.
Use applicable strength and fatigue data before claiming a margin or life.
Keep boiling or other correlation limits explicit.

Begin with a declared representative assembly if the company geometry is unavailable.
Check steady operation and a pulse cycle that affects the proposed decision.
Add creep, fracture, irradiation degradation, or resolved coolant physics only when the regime and claim require them.

Completion evidence: a conditional operating envelope with traceable constraints and the measurement needed to remove each important uncertainty.
A realistic-looking mount is not evidence of a physical load condition.

### 5. Complete uncertainty and model-discrepancy reasoning

The project has many refinement comparisons and assumed-input sweeps.
It still lacks a complete uncertainty argument for the main process decisions.
Keep discretization error, Monte Carlo sampling, data uncertainty, input uncertainty, and model discrepancy separate.
A two-level difference is not automatically a continuum-error bound.
An assumed parameter interval is not a probability distribution.
Shared nuclear data or shared transport methods do not give independent physical validation.

For each main output, declare the decision tolerance before the next campaign.
Test whether a disputed term can change that decision.
Use a conservative bound where it is applicable, and quantify important parameter degeneracies.
Identify which observation best separates the competing explanations.

Completion evidence: an uncertainty account for each principal conclusion, including a case where the decision cannot yet be made.

### 6. Turn the evidence archive into a course and capstone

The lessons contain substantial graduate material. They also contain much investigation history.
Tutorial 7 is now more than 1300 source lines; length alone does not prove a teaching defect.
However, the main path needs a clear separation between essential concepts, one worked study, optional depth, and historical failures.
Keep historical evidence available without requiring every reader to reconstruct the project chronology.

Use the existing Docs and tutorials. Do not create another course application.
Each capstone should connect a question, derivation, approximation, prediction, calculation, comparison, and written conclusion.
Map the main plots and controls to that sequence.
Make local inventory purity, delivered product assay, normalized density, recovery, and throughput distinct at every step.
The latest unified live/reference display improves this distinction; it does not complete the process study.

The [submission form](studies/MARATHON-SUBMISSION.md) is explicitly blank.
A learner must submit an unseen case, a derivation, a failed-result diagnosis, and a short design review.
Retain the first prediction and later correction separately.
A second person should reproduce the minimal study and challenge its assumptions.
Assistant-authored answers and generated review records cannot supply this evidence.

Completion evidence: two completed capstones and a recorded assessment against the existing rubric.
Obtain named independent review before claiming the project's formal human-review requirement is complete.

## Correct the project-level evidence picture

The main status page predates the completed native scattering and option4 precision extension.
The acceptance prose still says corrected target cases fail temperature convergence, while its current registry gate passes.
These are specific evidence-navigation defects. They do not justify changing an unrelated physical gate to pass.

Maintain one current study summary with links to accepted numerical evidence, retained failures, physical limits, and superseding results.
Review each G-01 through G-12 requirement against its actual evidence.
The present all-open table hides the distinction between missing work, existing unreviewed work, and requirements that need another person.
A document should not require a reader to infer the latest conclusion from dozens of appended reports.

Provide a portable minimal reproduction package for each capstone.
Pinned inputs, raw data, analysis, and a short command sequence should work outside this laptop.
Keep expensive full campaigns and their receipts separate from the small reproduction path.
Another person's successful reproduction remains unestablished.

## What to defer

Do not make a new renderer, more Rust migration, a full plant model, or generic three-dimensional turbulence the next graduate milestone.
The new option4 extension already passes all twelve declared cut/step comparisons for both backings.
Its [report](../reviews/graduate-activation-scattering-20261201/README.md) retains material, Livermore, and depth-to-thermal limits.
Do not describe scattering as wholly unimplemented.

The retained delayed-temperature sensitivity is around 1e-5 K under its short-exposure, fixed-operator assumptions.
Film and boundary uncertainties can control a much larger temperature decision.
Keep activation-completeness failures visible, particularly for dose, long exposure, and inventory claims.
Do not spend another campaign refining this tiny thermal term unless it can change the declared conclusion.
A different exposure or dose question requires its own budget; the short-run result cannot settle it.

## Recommended next completion sequence

1. Reconcile the study summaries and declare two bounded capstone questions with output budgets.
2. Complete or reject a physically compatible separator regime; keep product and power on the same trajectory.
3. Reproduce a matched public experiment and reserve an applicable comparison condition where data permit.
4. Complete the consistent-film, two-backing operating study with applicable boundary and failure assumptions.
5. Run the learner capstones, minimal independent reproduction, and named review.

The stopping condition is a defensible scientific conclusion and demonstrated understanding.
It is not an empty list of every possible omitted physical process.
Unavailable proprietary data must remain a hardware-validation limit rather than an unlimited software backlog.

## External basis

- [Marathon fuel cycle](https://www.marathonfusion.com/fusion-energy/): lithium enrichment, tritium breeding, and recycling architecture.
- [Marathon beam-driven fusion](https://www.marathonfusion.com/beam-driven-fusion/): deuterium ions, solid lithium tritide, and cooled substrate.
- [Marathon's 27 August 2026 release](https://www.prnewswire.com/news-releases/marathon-fusion-demonstrates-lithium-and-hydrogen-isotope-enrichment-using-proprietary-plasma-centrifuge-technology-302861336.html): reported enrichment; no complete matched operating dataset on the reviewed release page.
- [ASME VVUQ terminology](https://www.asme.org/codes-standards/find-codes-standards/verification-validation-and-uncertainty-quantification-terminology-in-computational-modeling-and-simulation): distinct verification, validation, and uncertainty concepts.

The external pages were checked on 1 December 2026. Company descriptions establish stated architecture and claims, not independent validation of our model.
