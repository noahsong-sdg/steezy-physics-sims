# Learning and Engineering Audit

Date: 2026-11-29.
Source baseline: `c7a2e421de292689d2fb5dc75ab045c64836011a`.
Scope: the Mass Spinner learning platform, including Marathon, Antares, and Laurelin.

## Purpose and result

The platform should teach how each system works and why an engineer makes a particular choice.
Start with broad interactive physics. Then examine material evidence and bounded engineering decisions.
Use the 3D model as an explanation tool throughout this path.

The current platform supports exploration and explains many model limits well.
It does not yet establish that a new hire can independently explain every major component or defend an unfamiliar engineering choice.
This is a coverage finding. It is not an observed learning outcome.

Five separate reviewers examined component learning, materials, Marathon, project navigation, and visual learning.
The lead reviewer checked the shared assessment state and the principal findings against source.
Source inspection and selected browser observations support this report.
No learner study, complete physics validation, security audit, or physical-device performance study was performed.
No application code changed during this audit.

## Visual design verdict

Keep the approved dark-metal style.
The metal finishes, narrow reflections, mechanical joints, and restrained color have a clear engineering purpose.
No visual redesign is needed to address the main teaching gaps.
More realistic surfaces do not establish model accuracy or learner understanding.
Use the [3D Rendering Style Guidelines](../design/3D-RENDERING-STYLE-GUIDELINES.md) for future render work.

## What counts as understanding

For each major component, require the learner to do these tasks:

1. State its purpose and location in the system.
2. Identify its inputs, outputs, interfaces, and relevant units.
3. Explain the physical mechanism and the applicable conservation law.
4. Predict a change before using a control.
5. Explain the result using the model and evidence.
6. Compare two options against a stated constraint.
7. Identify one failure mechanism and one model limit.
8. Identify the measurement or calculation needed before a real design choice.

Use one unfamiliar case to check transfer: the ability to apply learning to a different problem.
Do not use page visits, correct answer selection, or software tests as evidence of engineering competence.
Do not require a complete device simulator to teach these tasks.
Use explicit assumptions and small, internally consistent examples.

## Coverage map

“Present” means the reviewed source contains the teaching feature. It does not mean learners have mastered it.

| Learning object | Present | Main next step |
| --- | --- | --- |
| Centrifuge drive and rotation | Current, torque, ion/neutral response, zero-drive control | Predict and explain an unfamiliar powered case |
| Separation and collection | Density/composition distinction, purity/recovery, stages, pumping | Choose a constrained operating case |
| Marathon source and target | Beam stopping, neutron output, heat, evolving loading | Compare output against thermal and loading constraints |
| Marathon plant and fuel cycle | Process order, breeding, extraction, initial fuel, electrical accounts | Connect rates, delays, and available fuel inventory |
| Antares seven components | Purpose, individual equations, process map, paired examples | Connect energy accounts and test component tradeoffs |
| Antares fuel layers | Layer functions and selectable cutaway | Connect containment and thermal requirements |
| Materials simulations | Static defects, recorded MD, heat transport, kept failed checks | Reproduce a small result and qualify an engineering input |
| Antares thermal choice | Assumed conductivity range, temperature margin, ideal work bound | Defend a choice with an active material constraint |
| Antares field lessons | Electric force, magnetic force, vacuum examples | Assess charged/neutral response and program boundaries |
| Laurelin pulse system | Six component selections, pulse controls, traces, energy results | Add a guided mechanism and decision path |
| Mechanism directory and reference atlas | Seven interactive mechanisms and twelve reference mechanisms | Choose a model from operating conditions and evidence needs |
| Research records | Saved collision-study checks and unresolved limits | Explain which device claims the records cannot support |
| Project navigation | Simulator levels and Marathon tutorial index | Give all objects one visible learning route |

## Findings

Priority is based on the stated learning goal.
High findings block a central part of that goal. Medium findings weaken explanation, comparison, or access.
No critical calculation error was demonstrated in this audit. This does not qualify the calculations.
The report contains 7 high, 13 medium, and 1 low finding.
Repeated findings from different reviewers are combined below.

### H1 — The project lacks one complete learning map

Evidence: [documentation-page.mjs:11](../../scripts/documentation-page.mjs#L11).
The live documentation index lists Marathon tutorials but omits Antares and Laurelin.
Technical cause: its page list is specific to the Marathon path.
Simple cause: a learner cannot find the complete project curriculum from this index.
Add a project map with prerequisites, object routes, and expected outcomes.
Keep detailed lessons in their existing paths. This avoids a second curriculum.
Acceptance: a new hire can find each object and its next lesson without a direct link from the author.

### H2 — Assessment does not establish transfer across the taught mechanisms

Evidence: [antares-onboarding.ts:8](../../src/antares-onboarding.ts#L8), [antares-material-path.ts:25](../../src/antares-material-path.ts#L25), [playground-guide.ts:114](../../src/playground-guide.ts#L114).
Antares checks three foundation topics and two later choices. Marathon mainly supplies actions, explanations, and hints.
Technical cause: completion uses fixed answer identifiers, or has no learner-response state.
Simple cause: a learner can follow the path without explaining a new case.
Keep the current questions as practice. Add one unseen numerical or causal task for each major mechanism.
Use an independent engineer's rubric. Free-text presence alone must not grant competence.
Acceptance: change the example inputs and the controlling constraint. Check whether the learner changes the conclusion for the correct reason.

### H3 — Most component records explain purpose before they explain selection

Evidence: [component-inspector.ts:29](../../src/component-inspector.ts#L29), [component-actions.ts:6](../../src/component-actions.ts#L6), [antares-processes.ts:8](../../src/antares-processes.ts#L8).
Many components have purpose, material, and model-limit text, but no testable competing requirement.
Technical cause: descriptive component records and single-input examples do not encode a bounded choice.
Simple cause: the learner sees what a part does, but not why one design should be chosen.
Add one decision record per major component: interfaces, two options, one constraint, one failure, and necessary evidence.
Reuse existing controls and results. Do not invent private company specifications.
For the beam target, compare integrated neutron output, peak temperature, input energy, and loading over the same cycle.
Acceptance: give an option with better unconstrained performance but an unmet mandatory requirement. Require a justified rejection.

### H4 — Antares needs one common numerical energy account

Evidence: [antares-processes-ui.ts:22](../../src/antares-processes-ui.ts#L22), [antares-lessons.ts:25](../../src/antares-lessons.ts#L25).
Component experiments correctly disclose that their scalar examples operate independently.
Technical cause: heat transfer, cycle work, and electrical delivery use separate example inputs.
Simple cause: changing a component does not show the consequences throughout one plant example.
Add one assumed energy account after component exploration. Keep the independent experiments.
This is smaller and more defensible than a new plant simulator.
Acceptance: close every account within a declared tolerance, including compressor work, plant use, electrical loss, delivery, and rejected heat.

### H5 — The materials-to-design bridge ends at a correct warning

Evidence: [antares-material-path.ts:29](../../src/antares-material-path.ts#L29), [antares-thermal-ui.ts:34](../../src/antares-thermal-ui.ts#L34).
The material path rejects unqualified MD estimates. The engineering path then starts with an assumed conductivity range.
Technical cause: the two stages have separate input provenance and no qualification task between them.
Simple cause: the learner learns why a number is insufficient, but not how to select a usable number.
Add one worked choice between a simulation estimate, a source measurement, and an assumed teaching range.
Require temperature, specimen, uncertainty, and applicability reasons. Keep the existing model boundary.
Acceptance: an independent materials reviewer scores the learner's decision on an unfamiliar source record.

### H6 — Laurelin separates the input from the response during exploration

Evidence: [laurelin-workbench.ts:47](../../src/laurelin-workbench.ts#L47), [laurelin-scene.ts:6](../../src/laurelin-scene.ts#L6).
Live inspection confirmed that opening Plots hides Controls. Six component selections provide descriptions without a guided learning task.
Technical cause: the workbench panels are mutually exclusive, and component records have no linked experiment.
Simple cause: the learner must remember the input while searching for its effect.
Keep the active input and relevant trace visible together. Add a short prediction task for each principal pulse process.
Use the existing solver outputs before adding new physics.
Acceptance: a learner changes one input, identifies its trace, and explains the pulse response without switching away from that input.

### H7 — The Marathon fuel map omits the account that connects rates and delays

Evidence: [guide-plant.ts:38](../../src/guide-plant.ts#L38), [guide-plant.ts:79](../../src/guide-plant.ts#L79), [Tutorial 5:117](../UNDERSTANDING-MASS-SPINNER-05.md#L117).
The map explicitly shows connections rather than rates. The exhaust inventory example is separate from breeding and extraction.
Technical cause: map state changes highlights, not mass or delay state.
Simple cause: arrows show where fuel goes, but not how much is available or when it arrives.
Add one illustrative account for burn, return, breeding, extraction delay, and available inventory.
Use stated example inputs rather than unsupported plant performance.
Acceptance: compare equal breeding yields with different extraction delays. Require the correct initial-inventory conclusion and balance.

### M1 — The simulation recipe is available in code but missing from the lesson

Evidence: [sic_transport.py:44](../../scripts/antares/sic_transport.py#L44), [sic_transport.py:91](../../scripts/antares/sic_transport.py#L91).
The runner records preparation, the potential hash, input settings, measurement, and analysis.
Technical cause: the learner path mainly exposes result records and hashes.
Simple cause: the learner can examine the result without learning how to make it.
Link one annotated input deck and a short run procedure using an existing record.
Acceptance: a second person runs the pinned recipe and explains preparation, equilibration, drive, measurement, analysis, and saved evidence.
Compare declared invariants, not bitwise trajectory identity across different machines.

### M2 — The microscopic mechanism needs a short prerequisite sequence

Evidence: [antares-material-path.ts:18](../../src/antares-material-path.ts#L18), [antares-material-path.ts:55](../../src/antares-material-path.ts#L55).
The path distinguishes MD from DFT but starts near recorded outputs and the transport estimator.
Technical cause: force calculation, integration, sampled temperature, and energy transfer have no connected introductory exercise.
Simple cause: the learner sees atoms and plots without all the steps between them.
Add an illustrative potential → force → motion → temperature → energy-transfer sequence.
Separate static relaxation from finite-temperature dynamics.
Acceptance: explain why sparse snapshots do not resolve vibrations and why static vacancy energy does not predict conductivity.

### M3 — Material comparison changes the chart scale

Evidence: [antares-material-path.ts:39](../../src/antares-material-path.ts#L39), [antares-transport-ui.ts:72](../../src/antares-transport-ui.ts#L72).
Record selection replaces one active plot. Temperature bounds change with each selected record or window.
Technical cause: the plot calculates its axes from the current temperatures.
Simple cause: different physical gradients can look similar after rescaling.
Add a saved pair comparison with common axes and visible parameter differences.
Keep automatic scaling for single-record inspection.
Acceptance: equal physical gradients have equal displayed slopes in the comparison view.

### M4 — Numerical checks need one executable decision exercise

Evidence: [Tutorial 6:15](../UNDERSTANDING-MASS-SPINNER-06.md#L15), [guide-topics.ts:38](../../src/guide-topics.ts#L38), [antares-transport-ui.ts:47](../../src/antares-transport-ui.ts#L47).
The text separates verification, convergence, validation, blocks, nested prefixes, and independent records.
Technical cause: these distinctions mostly appear as explanation and precomputed results.
Simple cause: the learner reads about checking a result without making the checking decision.
Use existing saved records for one refinement task and one sampling-unit task.
Include a failed case and a stated decision tolerance.
Acceptance: distinguish numerical convergence from physical agreement, and distinguish nested blocks from independent runs.

### M5 — Core and drum lessons need the missing nuclear distinctions

Evidence: [antares-lessons.ts:13](../../src/antares-lessons.ts#L13), [antares-processes.ts:13](../../src/antares-processes.ts#L13).
The reviewed path teaches conduction and population multiplication. Feedback and delayed neutrons mainly appear as excluded effects.
Technical cause: the chosen scalar models omit the intervening nuclear and thermal mechanisms.
Simple cause: stopping multiplication can be confused with immediately removing all heat.
Add a sourced qualitative lesson on moderation, feedback, stored heat, and decay heat.
Do not add an unsupported reactor startup or transient model.
Acceptance: a nuclear reviewer checks the lesson, then scores an unfamiliar shutdown-heat explanation.

### M6 — Laurelin leaves useful existing energy evidence outside its teaching view

Evidence: [laurelin-physics.ts:82](../../src/laurelin-physics.ts#L82), [laurelin-workbench.ts:81](../../src/laurelin-workbench.ts#L81).
The solver contains residual, loss, remaining-energy, work, and burn information. The workbench shows selected totals and a validity sentence.
Technical cause: the displayed account uses only part of the existing result structure.
Simple cause: the learner cannot follow every important energy destination from the displayed totals.
Expose one complete account with the approximation limits beside it.
Use existing values before adding a coupled burn model.
Acceptance: close the declared energy account and identify a case outside the low-burn approximation.

### M7 — Automatic playback overstates component exploration

Evidence: [antares-ui.ts:48](../../src/antares-ui.ts#L48), [antares-ui.ts:98](../../src/antares-ui.ts#L98).
Playback calls the same selection function that adds components to the “explored” count.
Technical cause: automatic presentation and learner exploration share the visit mutation.
Simple cause: watching the sequence increases an exploration count without using those component activities.
Rename the count to “components shown,” or record explicit exploration separately.
Renaming is the smallest fix if this counter only records visual coverage.
Acceptance: playback alone must not increase a count described as learner exploration.

### M8 — The rendered boundary and calculated quantity need a clearer link

Evidence: [antares-ui.ts:35](../../src/antares-ui.ts#L35), [antares-ui.ts:58](../../src/antares-ui.ts#L58).
Changing a component input updates its equation output and plot, but not a physical-boundary annotation.
Technical cause: scalar results and scene selection have separate display paths.
Simple cause: the learner must connect the equation to the pictured process without visual help.
Add a selected-component annotation for its input, output, and boundary.
Keep calculated values distinct from illustrative motion. Do not imply an unsupported drum-angle relation.
Acceptance: an observer can locate the computed quantity and identify which parts of the animation are illustrative.

### M9 — Mechanism descriptions do not test model selection

Evidence: [methods.ts:18](../../src/methods.ts#L18), [tutorial-insights.ts:41](../../src/tutorial-insights.ts#L41).
The directory describes mechanism advantages, disadvantages, fidelity, and parameters.
Technical cause: the catalog starts from a mechanism rather than a problem with operating conditions and constraints.
Simple cause: the learner can repeat descriptions without knowing which model to use.
Add a selection task with species, charge states, collisionality, measurements, and a requested output.
Require a model choice and a reason to reject another model.
Acceptance: an independent expert scores the choice. Accept justified uncertainty when no available model supports the requested claim.

### M10 — Labels do not distinguish hidden surfaces

Evidence: [antares-scene.ts:279](../../src/antares-scene.ts#L279), [antares-ui.ts:205](../../src/antares-ui.ts#L205).
The live closed view keeps labels for internal components.
Technical cause: label visibility checks projection and depth, but not obstruction by another surface.
Simple cause: a label can point through an opaque cover without identifying the part as internal.
Mark blocked endpoints as internal. Use a distinct leader and offer the cutaway control.
Do not remove the hidden component from the learning path.
Acceptance: rotate the closed assembly, then open the cutaway. Visible and internal label states must change correctly.

### M11 — Resizing resets the inspection camera

Evidence: [antares-scene.ts:255](../../src/antares-scene.ts#L255), [resize evidence](telos-20261129/resize.log).
A live orbit changed the image. Resizing out and back restored the initial image exactly.
Technical cause: every resize calls the function that replaces the camera position and target.
Simple cause: changing the window size cancels the learner's inspection angle.
Update drawing size and camera aspect during ordinary resize. Reserve scene fitting for initial load, explicit reset, or scale changes.
This avoids a new camera-history mechanism.
Acceptance: preserve the camera transform after orbit, zoom, and resize. Explicit reset must still fit the selected view.

### M12 — Atomic framing hides physical cell-size differences

Evidence: [antares-scene.ts:264](../../src/antares-scene.ts#L264), [antares-ui.ts:151](../../src/antares-ui.ts#L151).
Each atomic record is fitted to its bounds. Adjacent text does not display the current cell lengths.
Technical cause: camera fitting normalizes apparent size while physical dimensions remain in the data.
Simple cause: different cells can occupy the same screen area.
Show x, y, and z lengths beside the view. Show a volume ratio for matched comparisons.
Add numerical context before adding more camera controls.
Acceptance: displayed lengths and ratios must match recorded bounds. The learner must distinguish physical size, camera magnification, and species markers.

### M13 — The accessible canvas name stays at reactor scale

Evidence: [antares.html:5](../../antares.html#L5), [antares-ui.ts:61](../../src/antares-ui.ts#L61), [live access check](telos-20261129/check.log).
Live inspection returned “Illustrative 3D reactor” for the fuel-layer and atomic views.
Technical cause: view changes update visible notes but not the canvas accessible name.
Simple cause: assistive technology still announces a reactor when the image shows atoms.
Update the name for each scale. Connect its description to the scale note and current record context.
Keep the existing text and component controls.
Acceptance: examine each accessibility-tree state, then test the complete path with a screen-reader user.

### L1 — Compact label buttons are difficult touch targets

Evidence: [antares.css:2](../../src/antares.css#L2), [label measurements](telos-20261129/check.log).
Measured label heights are 22 pixels on desktop and 28 pixels in a phone-sized viewport.
Technical cause: compact annotation padding also defines the pointer target.
Simple cause: the label is easier to read than to tap.
Enlarge the invisible pointer area where labels do not overlap. Preserve the larger component buttons as the main phone controls.
Acceptance: measure effective hit areas and test adjacent-label selection on a touch device.
These measurements do not establish a WCAG failure. Equivalent component controls remain available.

## Work order and independent acceptance

1. Define the project map and component learning contract.
2. Add unseen transfer tasks and bounded component choices.
3. Add the Antares energy account and materials qualification task.
4. Add the annotated simulation recipe and common-axis comparison.
5. Connect the Marathon fuel account and Laurelin pulse lessons.
6. Correct the verified interaction and access gaps.

Use separate reviewable changes. Keep each change within one teaching path or interaction boundary.
Do not add a new scientific domain to resolve these findings.

Use three independent acceptance gates:

- A domain expert checks equations, assumptions, interfaces, and reference cases.
- Automated checks verify units, balances, record identity, controls, and interaction state.
- New hires complete unfamiliar tasks without hints. Independent reviewers score their explanations against a fixed rubric.

Record wrong predictions and explanations, not only task completion.
Use those observations to revise the lesson. Do not claim learning effectiveness from passing software checks.

## Strengths to preserve

- Company statements, generic equations, illustrative geometry, and model limits remain separate.
- Failed scientific records remain available.
- Nested trajectories are not presented as independent repeats.
- Periodic heat transport includes both heat paths.
- Static defect calculations keep chemical-reference terms and atom identity.
- Antares separates sodium and nitrogen circuits, compressor work, rejected heat, and electrical losses.
- Marathon distinguishes density, composition, purity, recovery, numerical checks, and experimental accuracy.
- Tutorial examples can restore the learner's prior inputs.
- The current render supports direct inspection without continuous idle GPU drawing.

## Evidence limits

This report records source coverage and selected interface behavior.
It does not prove that every existing equation is correct or that every source claim remains current.
It does not establish company onboarding approval.
Obtain current primary-source checks when implementing new physical explanations or company-specific claims.
Obtain real learner observations before reporting educational effectiveness.

## Checks performed for this audit

- Five read-only reviews traced the current lesson, control, result, component, and assessment paths.
- Live `/learn.html` inspection confirmed the documentation-index omissions.
- Live `/laurelin.html` inspection confirmed the mutually exclusive Controls and Plots panels.
- [Visual inspection script](telos-20261129/check.mjs) confirmed canvas names and label dimensions.
- [Resize script](telos-20261129/resize.mjs) confirmed the inspection-camera reset through image comparison.
- [Closed-view capture](telos-20261129/closed.png) records the reviewed internal-component leaders.
- No new screen-reader study, physical-device test, learner trial, or CPU benchmark was performed.

Documentation checks passed:

- `npm run typecheck`
- `npm run typecheck:infrastructure`
- `npm run typecheck:boundaries`
- `npm run typecheck:tests`
- `npm run build` (existing large-chunk warning)
- `node --check docs/reviews/telos-20261129/check.mjs`
- `node --check docs/reviews/telos-20261129/resize.mjs`
- `git diff --check`
- All 55 local document, source, image, and evidence links resolve.

An independent reviewer found no blocker in the report's coverage, counts, links, or baseline render settings.
These checks validate the documents and build. They do not resolve the audit findings.

The renderer stops idle GPU drawing, but label projection and style work continue in the frame callback.
This is a source observation, not a measured performance regression.
Measure idle CPU work before giving that work a fix priority.
