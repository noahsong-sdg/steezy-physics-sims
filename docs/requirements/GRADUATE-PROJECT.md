# Graduate-level project requirements

**Date:** 29 November 2026, Pacific time.\
**Status:** Requirements defined; project acceptance not established.\
**Purpose:** Define the learning depth, simulation evidence, and engineering judgment required for this workbench.

## 1. Intended outcome

The workbench must support graduate-level study of selected plasma, nuclear, thermal, structural, and atomistic problems.
It must connect equations, assumptions, calculations, observations, and limits on decisions.
It must retain broad introductory coverage while developing the three bounded studies in Section 4.

A learner must be able to derive a model, justify its approximations, reproduce a reference, and assess its prediction.
A learner must also identify an experiment that could reject that prediction.
Passing interface exercises alone does not establish these abilities.

Graduate-level acceptance does not establish company-device validation, component survival, or complete plant performance.
The [physical acceptance criteria](../PROJECT-ACCEPTANCE.md) continue to govern those claims.
The [epistemic scope memo](../memos/PROJECT-STATUS-20261129.md) records the current assessment and its evidence.

This document defines requirements, not a claim of formal academic accreditation.
The project writing rules apply; complete ASD-STE100 compliance has not been independently established.

## 2. Depth and evidence terms

**Foundation coverage:** Explain the mechanism, units, governing equation, and a worked limiting case.
**Graduate coverage:** Derive the model, justify its regime, solve it numerically, and assess independent evidence and uncertainty.
**Research extension:** Resolve a narrow open question through competing explanations, independent checks, and a defensible conclusion.

**Observable:** A quantity connected to a stated measurement procedure, such as a detector count or product assay.
**Closure:** An additional relation used to determine quantities that the conservation equations do not determine alone.
**Identifiability:** Whether the available observations distinguish different model inputs or mechanisms.
**Held-out case:** A comparison case not used to fit the model inputs.
**Acceptance budget:** A declared maximum error or uncertainty for a stated output and decision.

Separate teaching depth, numerical resolution, experimental agreement, and decision authority in every assessment.
A professional solver name cannot substitute for evidence in any of these categories.

## 3. Requirements common to every bounded study

Each requirement must have an evidence entry in the [study status record](GRADUATE-STATUS.md).
Existing evidence can satisfy a requirement only after its applicability to the reviewed model revision is checked.

| ID | Requirement | Required acceptance evidence |
| --- | --- | --- |
| G-01 | State a bounded physical question and intended decision. | Defined inputs, outputs, operating range, observable, and excluded claims. Explain which decision would change with the answer. |
| G-02 | Derive the governing equations and boundary conditions. | Conservation-law derivation, units, source/loss terms, constitutive relations, and a declared equation for each solved unknown. Identify prescribed quantities. |
| G-03 | Establish the applicable physical regime. | Dimensionless parameters and timescale comparisons across the study range. Justify neglected terms and identify conditions that invalidate each approximation. |
| G-04 | Document the numerical method. | Spatial and temporal discretization, solver tolerances, boundary/event treatment, conservation accounting, and limitations on stability, positivity, or accuracy. |
| G-05 | Verify the implementation and numerical resolution. | Analytic or manufactured checks, conservation and failure controls, independent mesh/time/source refinements, and statistical checks where applicable. Use criteria declared before the acceptance run. |
| G-06 | Make an independent comparison. | A matched published component experiment and a methodologically independent numerical comparison where practical. Record source, geometry, units, normalization, detector response, and unresolved differences. |
| G-07 | Quantify uncertainty without mixing its sources. | Separate numerical error, random sampling, input uncertainty, nuclear/material data uncertainty, and model discrepancy. Propagate relevant terms to the observable. |
| G-08 | Test sensitivity and identifiability. | Identify influential inputs and indistinguishable explanations. Show which additional measurement would reduce the important uncertainty. Do not assign probability distributions without evidence. |
| G-09 | Preserve reproducibility. | Exact source revision, dependency/data identities, inputs, commands, raw outputs, analysis, random seeds, and a verified reproduction procedure. Retain rejected results. |
| G-10 | Build a graduate learning sequence. | Linked derivation, approximation exercise, prediction question, numerical investigation, independent comparison, and written interpretation in existing Docs and tutorials. |
| G-11 | Assess independent learner performance. | An unseen operating case, a derivation task, an error diagnosis, and a written design review. Apply the rubric in Section 7. Retain actual assessment evidence. |
| G-12 | Limit claims through an independent review. | A named human reviewer records physical applicability, numerical evidence, data limits, and unresolved objections. Distinguish automated review from human review. |

For G-06, inaccessible company measurements do not permit an invented validation case.
Use an applicable public component experiment and restrict the claim to that experiment.
If no applicable measurement exists, retain the experimental requirement as open.
Synthetic cases can verify implementation; they cannot establish experimental agreement.

For G-05 and G-07, declare a numerical acceptance budget for each decision-relevant output before the run.
Explain how the budget relates to the physical decision or measurement uncertainty.
An undeclared budget leaves acceptance open.
Do not change an existing threshold after observing a failed result.

## 4. Required bounded studies

### S-01: Plasma drive, transport, and extraction

**Question:** Under stated conditions, what limits separation and delivered product throughput?

The study must connect electrical drive, rotation, species transport, residence time, and extraction.
It must distinguish equilibrium enrichment from finite-time product delivery.
It must keep separate kinetic and reduced gas descriptions explicit where they are not physically closed together.

Required deliverables:

- **S-01.01:** Derive the current, torque, momentum, species, and energy balances used in the study.
- **S-01.02:** Identify prescribed conductivity, mobility, ionization, neutral coupling, and wall/electrode assumptions.
- **S-01.03:** Add a bounded electron-energy and ionization closure, or demonstrate that prescribing them meets the declared output budget.
- **S-01.04:** Compare electrical and rotation observables under the same stated conditions where data permit.
- **S-01.05:** Resolve feed, product, and tails inventories with explicit mixing and loss assumptions.
- **S-01.06:** Calculate purity, recovery, and throughput together; do not report equilibrium enrichment as delivered product performance.
- **S-01.07:** Examine collision-cell resolution, particle sampling, timestep effects, and applicable independent collision/orbit comparisons.
- **S-01.08:** Assess the symmetry and stability assumptions; identify when nonaxisymmetric physics could invalidate the result.
- **S-01.09:** Reserve at least one operating condition from input fitting for the final comparison where the data permit.

Acceptance requires G-01 through G-12 for the bounded study.
Unresolved discharge or extraction inputs must remain visible in the prediction uncertainty and claim limits.
Unknown inputs cannot become company-specific operating predictions.


### S-02: Delivered beam, target heating, and operating margin

**Question:** What limits the operating range of the declared beam-target assembly for copper and stainless-steel backings?

The study must connect the delivered charged source, reaction/transport deposition, solid heat flow, coolant response, and structural assumptions.
It must distinguish an operating margin under assumptions from evidence that a real component survives.

Required deliverables:

- **S-02.01:** Preserve one source identity and consistent beam footprint through delivery, deposition, thermal calculation, and exported results.
- **S-02.02:** Separate charged-beam heat, nuclear deposition, escaping energy, and unresolved neutral-product energy.
- **S-02.03:** Refine copper spatial resolution and steel time resolution to the existing 0.05 K temperature criterion.
- **S-02.04:** Check source, deposition, thermal, and structural resolution separately where each affects the stated output.
- **S-02.05:** Resolve deep-detector sampling and explain the retained matched shielding benchmark discrepancy.
- **S-02.06:** Establish the applicable stopping, film, backing, thermal-contact, coolant, and support inputs.
- **S-02.07:** Derive channel heat transfer and pressure-drop relations, with explicit limits on single-phase correlation use.
- **S-02.08:** Assess feedback from temperature, composition, and deformation; include it or bound its effect against the output budget.
- **S-02.09:** Demonstrate a physically meaningful support/load definition before interpreting peak stress or plastic response.
- **S-02.10:** Complete relevant activation production coverage and bound omitted delayed heat for any shutdown-heating claim.
- **S-02.11:** Identify fatigue, creep, fracture, and irradiation evidence required before a life prediction.

Acceptance requires G-01 through G-12 for both backing cases within the declared range.
A failure model is required when the study claims the corresponding failure margin.
If applicable properties or geometry are absent, report a conditional margin and keep hardware-survival acceptance open.

New coupled or delayed results must pass their existing physical gates before app integration.
A changed source cannot reuse an inapplicable frozen nuclear deposition profile.


### S-03: Finite-cell SiC heat transport and vacancy inference

**Question:** What explains the calculated conductivity and the apparent difference between perfect and vacancy-containing cells?

This study must separate numerical behavior, finite-size effects, material-model error, and a possible vacancy effect.
It must not infer reactor performance or irradiation dose from a single missing atom.

Required deliverables:

- **S-03.01:** Derive the heat-flux estimator, two-path periodic geometry factor, temperature-gradient fit, and unit conversion.
- **S-03.02:** Explain preparation, potential choice, reservoir behavior, equilibration, and the applicable physical regime.
- **S-03.03:** Examine cell length and transverse size separately from measurement duration and reservoir settings.
- **S-03.04:** Use independent trajectories and account for time correlation when calculating uncertainty.
- **S-03.05:** Declare an effect size and inference criterion before the acceptance comparison.
- **S-03.06:** Control or quantify the effects of equilibrium volume and preparation differences between the two cells.
- **S-03.07:** Explain the bulk-conductivity discrepancy or restrict the reported result to finite cells with an explicit unresolved discrepancy.
- **S-03.08:** Use a second suitable transport method, or justify and independently test the principal estimator assumptions.
- **S-03.09:** State the evidence needed to transfer the result to a component-scale material model.

Acceptance requires G-01 through G-12 for this bounded material question.
An inconclusive vacancy effect can be an acceptable study conclusion if the uncertainty and competing explanations are adequately resolved.
Passing local screens alone is insufficient.


## 5. Coverage across the workbench

Every row must have a linked learning page with its equations, assumptions, worked example, and model limits.
Foundation coverage is mandatory across all rows.
Graduate depth is mandatory within the named bounded studies; it is not claimed for every adjacent discipline.

| Topic | Required graduate connection | Principal evidence or exercise |
| --- | --- | --- |
| Charged-particle mechanics | S-01, S-02 | Derive Lorentz dynamics and invariants; compare orbit integration with an independent method. |
| Rotating equilibrium and separation | S-01 | Derive equilibrium composition and explain its difference from finite-throughput separation. |
| Coulomb collisions and kinetic transport | S-01 | Derive the applicable collision approximation; distinguish conservation from distribution-law agreement. |
| Neutral gas and electrical drive | S-01 | Derive momentum/energy transfer and current continuity; assess discharge closures. |
| Extraction and fuel processing | S-01 | Close feed/product/tails inventories; explain purity–recovery–throughput tradeoffs. |
| Beam optics and source delivery | S-02 | Derive the envelope approximation and distinguish charged delivery from neutral losses. |
| Beam-target reactions and stopping | S-02 | Derive reaction probability and the energy ledger; assess stopping-data applicability. |
| Neutron/photon transport | S-02 | Connect first-flight attenuation to multiple-collision transport and detector response. |
| Heat conduction and coolant flow | S-02 | Derive conservative solid/channel coupling; assess correlations and feedback. |
| Elasticity and plasticity | S-02 | Derive thermal strain, equilibrium, constitutive response, and support conditions. |
| Activation and shutdown | S-02 | Derive production/decay balances and assess reaction coverage and delayed heat. |
| Atomistic material transport | S-03 | Connect trajectories and reservoir energies to conductivity and its uncertainty. |
| Plant interfaces | S-01, S-02 | Close declared power/inventory interfaces; identify missing plant systems before a plant claim. |
| Numerical methods and inference | All studies | Assess conservation, resolution, identifiability, independent comparisons, and model discrepancy. |

Keep the current Docs and tutorials structure.
Do not introduce a separate course application or duplicate learner-progress system.
Include professional methods as references where applicable; do not imply that using a solver validates our inputs.

## 6. Ordered work packages

The order reflects dependency and expected scientific value, not estimated completion dates.
Items remain open until the required evidence is reviewed.

| Package | Priority and dependencies | Deliverable and completion gate |
| --- | --- | --- |
| WP-01 | First; no new solver required | Define the three study questions, observables, parameter ranges, evidence sources, and acceptance budgets. Complete G-01 and the study-specific protocols. |
| WP-02 | First technical work; after WP-01 | Close or diagnose existing target convergence, deep-detector sampling, and shielding discrepancy. Preserve failures and separate numerical from physical causes. |
| WP-03 | Main Marathon depth; after WP-01 | Establish the S-01 discharge/neutral closure and applicable electrical/rotation comparisons. Assess identifiability and stability assumptions. |
| WP-04 | After the S-01 drive/transport basis | Complete extraction and finite-throughput balances. Demonstrate the purity–recovery–throughput calculation and held-out comparison. |
| WP-05 | After WP-02 for rankings or margins | Qualify S-02 source/material inputs, feedback, coolant assumptions, and support definitions. Close activation evidence for shutdown claims. |
| WP-06 | Separate materials work; after WP-01 | Resolve S-03 sampling, finite-size, estimator, and preparation issues. Report a supported effect, null result, or bounded inconclusive result. |
| WP-07 | Alongside each technical package | Add the corresponding derivations, numerical investigations, and assessment tasks to existing tutorials. Complete G-10 and G-11. |
| WP-08 | Final; after the study evidence exists | Review all requirement IDs, reproduce the evidence, and obtain the named human review. Record remaining device/plant limitations. |

Do not add full three-dimensional turbulence or resolved boiling only to increase model complexity.
First establish whether the omitted process can change the declared observable beyond its acceptance budget.
Add the required physics when that assessment demonstrates the need.

## 7. Learning and project acceptance

Assess each study with the following rubric.
A pass requires evidence for every row; a numerical total cannot compensate for a failed essential criterion.

| Criterion | Pass evidence |
| --- | --- |
| Derivation | The learner derives the main balances and explains every closure and boundary condition. |
| Regime judgment | The learner identifies at least one applicable case and one case outside the approximation. |
| Numerical judgment | The learner diagnoses a supplied failure and distinguishes numerical error from physical disagreement. |
| Prediction | The learner predicts an unseen case before calculating it and explains the result afterward. |
| Evidence judgment | The learner distinguishes measurement, assumption, illustration, and calculation, including data-fit and held-out cases. |
| Engineering judgment | The learner explains what decision the result supports and what evidence is still missing. |

Retain the task, initial answer, calculation, interpretation, and reviewer feedback.
Record unmet criteria rather than replacing them with completion badges.

To accept the graduate-level workbench:

1. Complete the topic map in Section 5.
2. Complete G-01 through G-12 for S-01, S-02, and S-03.
3. Review every study-specific deliverable in Section 4.
4. Record actual learner-assessment evidence against the rubric.
5. Review existing physical gates without weakening their claim boundaries.
6. Verify desktop and phone access to the learning and evidence paths.
7. Record the source revision and named reviewer decision.

A bounded graduate study can pass without proving company-device performance.
Any stronger physical claim still requires its own complete acceptance evidence.
If a required comparison or input is missing, record the corresponding requirement as open.
Do not silently reduce the study scope to obtain a passing status.

## 8. Evidence record and current baseline

Use a review table with these columns for each study:

`Requirement ID | status | model revision | evidence path | applicable range | reviewer | remaining gap`

Permitted status values are `open`, `in progress`, `ready for review`, and `accepted`.
An evidence path alone does not establish acceptance.
A reviewer must inspect whether the evidence proves the complete requirement.

The existing machine checker covers the [physical scope registry](../../web-assets/marathon-reference/model-scope.json).
It does not enforce this graduate curriculum, assessment rubric, or all new study requirements.
Keep the manual requirement review explicit until an implementation covers the same scope.
Do not relabel an existing green software check as graduate-project acceptance.

Current evidence to assess:

- Selected orbit/formulary comparisons and unresolved collision-reference limits: [external references](../EXTERNAL-REFERENCE-RESULTS-V11.md).
- Implementation consistency and performance, not device validation: [Rust comparison](../reviews/rust-fixed-scan-20261128/README.md).
- Five failed and three pending physical requirements: [retained acceptance report](../../output/pause-20261129/physical-acceptance.json).
- Finite-cell material evidence and unresolved vacancy/bulk interpretation: [Antares audit](../ANTARES-COMPLETION-AUDIT.md).
- Learning-flow and software checks: [cleanup review](../reviews/pause-20261129/README.md).

None of these records alone establishes G-01 through G-12 for a complete study.
WP-01 must create the study review tables before later work can claim closure.

## 9. Research extension beyond the graduate requirements

A research extension must select a narrower unresolved question after the relevant graduate study is qualified.
It must define competing explanations, a discriminating test, declared inference criteria, and independent review.
A null or negative result is acceptable when the evidence resolves the question within a stated range.

Potential questions include the limiting separation mechanism, the dominant target uncertainty, and the independent vacancy contribution to conductivity.
Do not promise novelty or a publishable result before the investigation.
This extension is separate from the mandatory graduate-project acceptance above.
