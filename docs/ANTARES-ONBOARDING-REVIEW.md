# Antares onboarding review

Review date: 28 November 2026.

## Evidence and limits

This review combines static source inspection and the parallel design, teaching, and engineering reviews.
It does not measure learning outcomes. It does not establish company approval or independently validated reactor performance.

The public-source register is in `docs/ANTARES-PLAN.md` and `docs/ANTARES-MATERIAL-SOURCES.md`.
This review checked the local source descriptions. It did not independently confirm every external claim.
Public Antares statements, generic engineering principles, assumed inputs, and local simulation results must remain separate.
The public neutral-beam award does not establish integration with the R1 reactor.

## First iteration findings

| Finding | Evidence and technical cause | Change or remaining action |
| --- | --- | --- |
| Overview lessons do not require a competing choice. | `src/antares-lessons.ts` supplies seven scalar models. Most outputs change monotonically with one input. | Add the generic thermal exercise in `src/antares-thermal.ts` and `src/antares-thermal-ui.ts`. It connects temperature margin with an ideal work bound. |
| Exploration does not establish understanding. | `src/antares-ui.ts` counts visited components. The count measures navigation, not mastery. | The thermal exercise collects a prediction and a transfer answer. Broader assessment remains necessary. |
| Rendering obscured component shape and material differences. | Scene materials and lighting controlled surface appearance; weak reflections reduced visible curvature. | Studio lighting, distinct finishes, and mechanical joints improve shape inspection. These remain illustrative geometry. |
| View changes interrupted inspection. | Reframing the camera during inspection changed the learner's chosen viewpoint. | Preserve the camera for changes that do not change the view or exploded state. |
| Labels competed on small screens. | Multiple projected annotations used limited screen space. | Show the selected annotation on mobile. Verify the complete selection path on a phone. |
| Repeated drawing creates unnecessary work. | Frame updates repeated SVG, DOM, and GPU work even while paused. A software-rendered phone test measured 47 canvas clears in two seconds before the change and zero after it (390 × 844 CSS pixels, DPR 3, SwiftShader). | Cache annotation anchors and skip unchanged SVG updates. Draw only after scene changes, while playback and camera damping still advance. Desktop and phone regressions verify idle drawing stops. |
| Transport history is difficult to navigate. | `src/antares-transport-ui.ts` exposes 23 records through a largely flat comparison structure. | Group records by the scientific question: length, sampling, reservoir response, and defects. Preserve failed cases and provenance. |
| The material path is deeper than the engineering path. | Recorded transport diagnostics exceed the depth of the system equations. | Connect material uncertainty to a generic engineering consequence before adding more simulation records. |

The thermal exercise uses assumed geometry, heat input, sink temperature, and a temperature limit.
It combines steady slab conduction with a reversible heat-engine bound.
It does not model a complete reactor, a TRISO particle, or an actual Brayton cycle.
A higher hot-side temperature increases the work bound but reduces the assumed material temperature margin.
This is a useful first decision because its equations and limitations remain visible and independently checkable.

The changes above are implementation observations or team-reported changes during this iteration.
Their acceptance still requires the release checks and live inspection.
Improved appearance alone does not establish better understanding.

## Next acceptance gates

1. **Independent technical review.** Ask a nuclear engineer to review public claims, component functions, material assignments, and model limits.
   Record corrections and unresolved questions. Do not imply that realistic geometry represents an Antares construction drawing.
2. **A complete scale path.** Let a learner move from assembly to fuel coatings, then atoms, then a measured property and system consequence.
   Explain each change of scale. Separate recorded positions, schematic geometry, and calculated quantities at every step.
3. **An independently checked thermal decision.** Reproduce the thermal exercise outside the application.
   Check units, limiting cases, energy conservation, and parameter boundaries. Compare an applicable published worked example.
4. **Finite simulation versus bulk material.** Require learners to explain why a short, finite molecular-dynamics calculation is not bulk conductivity.
   Preserve length, reservoir, sampling, potential, and independent-repeat checks. A passed local screen must not become general material validation.
5. **Novice transfer.** Observe learners with the intended technical background, without coaching.
   Give an unfamiliar thermal case. Require a prediction, a justified choice, and identification of missing evidence.
   Record errors and assistance. Set acceptance criteria before the sessions; a visit count is insufficient.
6. **Reliable visual inspection.** Verify keyboard selection, phone labels, camera preservation, and the assembly-to-atoms path on the deployed release.
   Measure frame time and idle work on a representative phone. Set performance targets from those measurements.

## Later engineering depth

Add an ideal Brayton-cycle exercise only after the thermal decision is clear.
Show turbine work, compressor work, net work, and rejected heat before component losses.
Use sourced examples and explicit assumptions. Do not assign unpublished R1 operating values.

For heat pipes, separate required mass flow from transport capacity and operating limits.
For accelerators, add a separate beam-power budget before more elaborate particle animation.
Each addition needs an independent reference calculation and a clear decision for the learner.

The current product is a learning prototype with traceable evidence and explicit limits.
Company onboarding readiness remains an acceptance target, not a completed result.

## Thermal model reference check

The equations were checked against these teaching references on 28 November 2026:

- [MIT: steady one-dimensional conduction](https://web.mit.edu/course/16/16.unified/www/FALL/thermodynamics/notes/node117.html), equation 16.20.
  Constant conductivity and area give the plane-slab temperature drop used here.
- [OpenStax: Carnot heat engines](https://openstax.org/books/college-physics/pages/15-4-carnots-perfect-heat-engine-the-second-law-of-thermodynamics-restated), equation 15.34.
  Absolute reservoir temperatures set an upper efficiency bound.

At 50 kW, 10 mm thickness, 0.1 m² area, and 50 W/(m K), direct substitution gives a 100 K slab drop.
At an 800 K engine hot side and a 300 K sink, the efficiency bound is 0.625.
The work bound is 31.25 kW; minimum rejected heat is 18.75 kW.
These checks establish agreement with the stated elementary model. They do not validate the assumed hardware or engineering limits.

The first iteration left a render issue: the closed outer cover was a thin surface, while the cutaway shell had visible wall thickness.
This is illustrative geometry, but matching their construction would improve the next inspection pass.

## First iteration local verification

The final implementation passed these checks:

- `npm run build`.
- `npm run typecheck`, `npm run typecheck:tests`, and `npm run typecheck:infrastructure`.
- `npm run lint` and `git diff --check`.
- `node --import tsx --test tests/antares*.test.ts`: 52 passed.
- `PLAYWRIGHT_BASE_URL=http://127.0.0.1:4185 npm run test:browser -- e2e/antares.spec.ts e2e/antares-rendering.spec.ts`: 70 passed across desktop and phone.

Screenshot inspection covered the default assembly, TRISO cutaway, selected phone annotation, and both thermal layouts.
An earlier browser run found an insertion-order regression caused by reusing the materials section class.
The thermal section now has its own class. The existing section-order regression test passes on both layouts.
These checks establish local implementation behavior. They do not measure onboarding effectiveness or actual phone GPU performance.

The rendering regression exercises actual WebGL context loss and restoration. Generated studio reflections must be rebuilt after loss. The handler restores the clear color and rounded viewport after environment generation. Desktop and phone checks require exact before-and-after PNG equality within the same browser, and verify that drawing stops again when idle. These are implementation checks, not a physical-device performance benchmark.


## Connected onboarding iteration

The next iteration connects three stages: broad interactive physics, recorded materials simulations, and an engineering choice.
The assembly appears before the route menu. Detailed route activities expand on request to preserve the phone view.
Learners can open every stage. Navigation does not earn a reasoning check.
Three foundation questions test energy balance, shield-model limits, and multiplication per generation.
Changed answers revoke their earned checks until the learner submits a correct answer.
Checks last for the current session. They do not establish mastery or company qualification.

The flat transport selector made record selection difficult before a learner had a scientific question.
Five guided comparisons now cover steady flow, sampling and repeats, cell size, reservoir response, and defects.
The guide uses the existing record selection path. All 23 records, failed screens, plots, and raw downloads remain available.
The selected record is explicit. The method path connects atom positions, reservoir energy, temperature gradient, an estimate, and its limits.
The evidence question requires a finite-cell conclusion and independent repeats with finite-size controls.
This approach adds a question before each comparison without changing the scientific records or their acceptance screens.

The nominal conductivity gave one temperature margin and hid sensitivity to a lower material property.
An assumed conductivity range now gives a margin range and a coupled decision against two teaching targets.
The spread is not measured uncertainty, a confidence interval, or an Antares material specification.
A saved case supports comparison. A separate decision question requires a justified choice and the ideal-work limitation.
The existing slab and reversible-engine equations remain visible. A complete cycle model would need further assumptions and evidence.
At conductivity 40 W/(m K), a 25 percent spread gives a lower endpoint of 30 W/(m K).
For hot-side temperatures of 850 K and 800 K, the worst margins are 83.3 K and 133.3 K.
Their ideal work bounds are 32.35 kW and 31.25 kW. Only the second case meets both stated model targets.
Independent arithmetic reproduced these values and the energy balance. The teaching references above support the equations, not the assumed hardware.

The closed cover lacked the finite wall used by the cutaway. Some labels used component centers instead of visible surfaces.
Both cover states now use the same annular-wall construction. Flat shield flanges and visible bolts improve shape inspection.
Component-local surface anchors move with the exploded assembly.
Ray tests verify inner, outer, and end faces, the open bore, selection, and anchor ownership.
This keeps the assembly interactive and preserves drawing only when needed. It does not establish actual Antares geometry.

The team reviewed physics, assessment state, integration, materials evidence, and visual selection in parallel.
A separate review found no blocking error in these changed paths.
The language review consulted the complete ASD-STE100 Issue 9 rules and dictionary. This is not certified compliance.
Remaining external acceptance requires an independent nuclear engineer, observed novice transfer, and measurements on a physical phone.
No local simulation record qualifies a bulk material property or company operating limit.

### Connected iteration local checks

- `npm run build`: passed.
- `npm run typecheck`, `npm run typecheck:tests`, `npm run typecheck:infrastructure`, and `npm run typecheck:boundaries`: passed.
- `npm run lint` and `git diff --check`: passed.
- `node --import tsx --test tests/antares*.test.ts`: 67 passed.
- The combined Antares, onboarding, and rendering browser run passed 71 of 72 checks across desktop and phone.
  The remaining check failed during capture of the expanded phone lesson, after its behavior assertions passed.
  The capture now uses CSS-pixel scale. The focused thermal check then passed on both layouts (2 passed).
- Axe checks on the new route, foundation checkpoint, materials guide, and thermal section found no violations on either layout.
- Screenshot review covered the phone first view, assembly, closed cover, materials guide, and engineering range.

The screenshot change controls artifact resolution. It preserves all behavior assertions and the full lesson capture.
The complete isolated CI and deployed checks remain release gates.

## Fresh new-hire walkthrough

A fresh team reviewed the live release as technically literate new hires.
These are agent walkthroughs, not observed human learning outcomes.
The team checked physics terms, materials evidence, engineering decisions, visual inspection, and shared-view navigation in parallel.

| Observed gap | Cause | Focused change |
| --- | --- | --- |
| Component selection can leave its numerical lesson offscreen. | The selected component updates without moving the shared viewer. | Add an explicit lesson link and a return link. Preserve the camera during inspection. |
| Layer controls can change a particle thousands of pixels above the material text. | One viewer serves all scales, but the layer controls are farther down the page. | Add a selected-layer view action and a return to the layer function. |
| Opening vacancy atoms can show the perfect reference. | The guide always called the reference snapshot action. | Route vacancy selection to its actual snapshots. Name reference-only views for other records. |
| Foundation questions use terms without local definitions. | The checkpoint assumes knowledge from the model descriptions. | Define heat, work, power, uncollided fraction, absorbed dose, neutron generation, and k. Link each question to its model. |
| Engineering candidates cannot be tried directly. | Their input values appear only in prose, far from the controls on a phone. | Set each candidate through the existing calculation path. Show its computed result beside the decision. |
| Signed case differences need interpretation. | The comparison prints numbers without their direction. | State whether work bound and minimum margin increase or decrease. |
| Metal faces have broad, flat reflections and weak depth. | Broad studio panels and shared finishes hide edges. Parts do not cast self-shadows. | Use narrow silver highlights, restrained warm fill, separate charcoal finishes, and bounded self-shadows. |

The materials explanation also connects the periodic box to two heat paths.
It defines the area and temperature gradient in the conductivity estimate.
All 23 records, raw downloads, failures, and scientific acceptance screens remain available.
No raw simulation record or physical model changed in this iteration.
Navigation, model review, and candidate selection do not earn assessment credit.

The navigation fixes use explicit actions because automatic scrolling would interrupt camera inspection.
The engineering buttons reuse the existing calculation, which keeps the candidate results and displayed controls consistent.
The render changes preserve illustrative geometry, surface anchors, picking, and drawing only when needed.
A 1024-by-1024 shadow map limits the added render resource. Physical-phone frame timing remains unmeasured.

The independent reviewer found no blocking model, state, or provenance error in the changed paths.
Local checks passed: all four typechecks, lint, 71 Antares unit tests, and six desktop/phone onboarding journey checks.
The source language review used the complete STE rules and dictionary. No certified compliance is claimed.
Final build, full browser checks, isolated CI, and live verification remain release gates.

## Process teaching and mechanical detail

The next review used the actual Marathon plant lesson, `docs/UNDERSTANDING-MASS-SPINNER-05.md` (Tutorial 5).
Its process figures are in `src/guide-plant.ts`. Its control-linked worked examples are in `src/guide-topics.ts`.
The useful pattern is process, location, material or energy path, controlled experiment, and model boundary.
The lesson also separates initial dependencies from processes that operate together.
This iteration transfers that teaching structure. It does not transfer fusion reactions into the fission model.

The Antares component lessons previously placed a scalar equation after a short purpose statement.
A learner could change a number without understanding the mechanism or the engineering choice.
The deeper component path connects mechanism, competing design requirements, and the existing calculation.
Worked pairs set the real controls, change one stated input, and keep the model limits visible.
No additional simulation fidelity follows from a longer explanation.

The former five-stage energy sequence did not show the complete process topology.
The system map separates the sodium path from the nitrogen loop. It shows work, rejected heat, and internal electrical use.
Heat transfer through an exchanger does not mix the two working materials.
The sequence remains explanatory. It is not an Antares startup procedure or a calculated flow field.

The thermal diagram previously showed outputs without a guided causal path through its controls.
The revised explanation connects conduction resistance, the reversible work bound, rejected heat, and material margin.
The equations and assumed inputs remain unchanged.

The earlier studio-lighting pass improved highlights, but basic cylinders and flat joints still looked schematic.
The next render pass adds illustrative machined interfaces, end bells, collars, and fasteners.
These details keep component ownership, picking, open bores, camera behavior, and context recovery intact.
They do not represent measured Antares construction details.

Primary sources reopened for this iteration:
- [Antares public R1 architecture](https://antaresindustries.com/): the named subsystems and recuperated closed nitrogen cycle.
- [MIT Brayton-cycle teaching notes](https://web.mit.edu/16.unified/www/SPRING/propulsion/notes/node27.html): compression, heat addition, expansion, cooling, and compressor work.

The Marathon source comparison passed `tests/guide-plant.test.ts` and `tests/tutorial-fuel-processes.test.ts` (5 tests).
Final implementation checks and publication evidence belong in the release record.

Independent review found no blocking model, topology, or state error in the new paths.
The review corrected an electrical-input label and checked the complete STE dictionary.
Repeated mechanical details share five new draw objects. The assembly has 157 meshes and 44,136 triangles.
The existing analytic models, recorded material data, and assessment requirements stay unchanged.
The new comparison controls use the existing calculation to prevent different results in the tutorial and the main controls.

The final visual check found a heat line through the plant-use equipment box.
Its coordinates crossed the box interior, which could imply an incorrect heat connection.
The corrected line enters the heater from the right. A geometry test rejects intersections with unrelated equipment.
The test fails with the former path and passes with the correction.

## Metal finish and a new learner review

Different reviewers examined the physics, materials, and navigation paths as new employees.
The comparison controls replaced each result, which made learners remember the first value.
The lesson now keeps both specified results and explains their physical relation after both cases are used.
It uses the existing equations. Each component experiment operates independently.

The materials path now distinguishes crystal unit cells from independent simulation boxes.
It identifies reservoir temperature targets as inputs and reservoir power as a measured response.
The engineering handoff states that its specified conductivity range does not come from the selected MD estimate.
The recorded results and their failed screens do not change.

Some navigation actions scrolled the page but left keyboard focus at the previous control.
Explicit inspection actions now move focus to the displayed lesson or evidence.
Navigation still gives no assessment credit.

Flat normals on curved extruded walls caused reflection bands.
Creased normals make the curved reflections continuous and keep the end faces flat.
A shared, repeatable surface map adds small roughness changes to exposed metal.
Broader studio panels and less warm light decrease white glare and orange reflections.
The standard material preserves the existing interactive render path without more geometry.
The scene keeps 157 meshes and 44,136 triangles. The geometry is illustrative.

Regression checks include the results kept for comparison, focus transfer, material boundaries, and curved surface normals.
The former normals fail the new seam check. The corrected normals pass it.
Final checks and publication evidence belong in the release record.
