# Antares onboarding review

Review date: 28 November 2026.

## Evidence and limits

This review combines static source inspection and the parallel design, teaching, and engineering reviews.
It does not measure learning outcomes. It does not establish company approval or independently validated reactor performance.

The public-source register is in `docs/ANTARES-PLAN.md` and `docs/ANTARES-MATERIAL-SOURCES.md`.
This review checked the local source descriptions. It did not independently confirm every external claim.
Public Antares statements, generic engineering principles, assumed inputs, and local simulation results must remain separate.
The public neutral-beam award does not establish integration with the R1 reactor.

## Findings and this iteration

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

Remaining render issue: the closed outer cover is a thin surface, while the cutaway shell has visible wall thickness.
This is illustrative geometry, but matching their construction would improve the next inspection pass.

## Local verification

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
