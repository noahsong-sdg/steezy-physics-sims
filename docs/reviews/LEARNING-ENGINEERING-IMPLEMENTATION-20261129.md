# Learning and Engineering Implementation

This record follows the [21-finding audit](LEARNING-ENGINEERING-AUDIT-20261129.md).
The changes deepen the existing learning paths. They do not add another scientific domain.
The approved metal and lighting settings remain unchanged.

## Changes and reasons

Each row identifies the original cause and the implemented response.
The audit contains the full technical and plain-language problem descriptions.

| Finding | Cause and learner problem | Implemented change | Why this change |
| --- | --- | --- | --- |
| H1 | Separate navigation catalogs omit a complete route. | The learning index covers eight routes with prerequisites, first tasks, and review tasks. | Existing lessons stay in place. No second curriculum is needed. |
| H2 | Fixed answers or page actions do not test a new case. | Added prediction, calculation, changed-requirement, and explanation tasks across the learning paths. | Numerical feedback checks arithmetic. Independent review remains necessary for explanations. |
| H3 | Component metadata describes purpose without a competing constraint. | Added component interfaces, options, constraints, failures, and evidence needs. Antares and beam examples include bounded numerical choices. | Existing models support the examples. Hardware limits remain explicit assumptions. |
| H4 | Independent component examples have separate energy inputs. | Added one common Antares heat, shaft-work, electricity, loss, and rejection account. | The account teaches system conservation without claiming a plant solver. |
| H5 | The material path rejects MD input without teaching qualification. | Added an evidence-choice task with specimen, temperature, range, and uncovered-use cases. | The learner must justify applicability before using a material input. |
| H6 | Mutually exclusive Laurelin panels separate inputs and traces. | Parameters and plots can remain visible together, with an adjacent response on narrow screens. Added three pulse experiments. | The workbench keeps its current solver and controls. |
| H7 | The fuel map has connections but no rate or delay state. | Added burn, exhaust return, breeding, extraction delay, initial supply, and available-inventory accounts. | A small constant-rate example makes the missing system balance explicit. |
| M1 | Simulation provenance appears mainly as processed records. | Added a downloadable annotated recipe for the existing 30 ps SiC calculation. | The recipe follows one runner, potential hash, input deck, analysis, and export. |
| M2 | The lesson begins near recorded outputs. | Added a potential → force → motion → temperature → heat explanation and illustrative spring control. | The control teaches the causal step without representing a SiC force model. |
| M3 | Each record recalculates its own chart scale. | Added kept/current full profiles on shared angstrom and kelvin axes, with identity and parameter tables. | Single-record inspection keeps its useful automatic scale. |
| M4 | Numerical and sampling cautions remain precomputed explanations. | Added refinement-tolerance and nested-record tasks. Failed evidence remains visible. | Existing records supply the evidence without changing scientific thresholds. |
| M5 | Conduction and generation models omit intervening mechanisms. | Added sourced nuclear distinctions for moderation, feedback, stored heat, and decay heat. | Qualitative explanation avoids an unsupported reactor transient model. |
| M6 | The Laurelin display selects only some returned energy terms. | Added the existing full thermal account, electrical account, residual, burn fraction, and validity context. | No new burn or electrical model is introduced. |
| M7 | Playback and exploration share a visited set. | Renamed the count to “components shown.” | This is the smallest change that makes the counter describe its actual state. |
| M8 | Scalar output and rendered component have separate explanation paths. | Added selected-component input/output and boundary annotations beside the calculation. | The annotation does not invent a drum angle or a measured temperature field. |
| M9 | The mechanism catalog starts from models rather than conditions. | Added model-selection cases with required outputs and an unsupported-performance case. | The task tests model scope without creating another solver. |
| M10 | Projected labels ignore obstruction by opaque surfaces. | Added obstruction tests, internal labels, and distinct internal leaders. | Hidden components remain available without appearing to be exposed surfaces. |
| M11 | Every resize calls camera reset. | Ordinary resize changes the drawing size and aspect while keeping the inspection camera. | Explicit reset and scale changes still fit the scene. No camera-history system is needed. |
| M12 | Per-record fitting removes apparent cell-size differences. | Added recorded cell lengths, volumes, and matched comparison ratios. | Numerical dimensions explain scale without adding ambiguous camera controls. |
| M13 | Accessible canvas text does not follow view state. | Canvas names and descriptions now identify reactor, fuel particle, or recorded atoms. | Existing component controls and text remain available. |
| L1 | Compact labels also define small pointer targets. | Enlarged phone label targets while keeping the compact annotation style and component controls. | The selected phone label remains separate from adjacent labels. |

## Additional demonstrated bug

Laurelin could show a blank paused canvas after resize.
The resize handler cleared the drawing buffer without drawing the scene again.
Camera changes could also leave the previous image on screen.
On-demand redraws now follow resize and camera changes.
This keeps idle rendering stopped rather than adding a continuous animation loop.

## Verification fixture corrections

The full local test run exposed two existing test assumptions.
Vite resolves the macOS `/var` alias to `/private/var`, but the identity fixture compared the original path.
The fixture now uses the canonical path. The production identity plugin and hash assertions remain unchanged.

The retained heat streams open concurrently. Any requested stream can report its missing file first.
The assertion now accepts the three requested first-step filenames.
It still requires a missing-file error, no new files, and no protocol rejection.
These test corrections preserve the checks without changing production behavior.

The first full browser gate found three old documentation-test assumptions.
The index now intentionally has four sections, and the new route repeats some catalog destinations.
The tests now identify the tutorial catalog explicitly and require both new sections.
They still check embedded-reader navigation, accepted-input preservation, typography, overflow, and accessibility.
All six affected desktop and phone checks passed after the correction.

## Narrow-screen navigation correction

The added reading links made the simulator navigation wider than the available phone header row.
The navigation could not shrink. Reset and Copy link painted over Reactor and intercepted its clicks.
The reading links now share the existing second header row below 1000 pixels.
All links remain visible. The fix adds no header row and does not force clicks through an obstruction.
The regression checks the real pointer targets before exercising Reactor and the tutorial return action.
The desktop and phone checks passed. Reopened captures show both header rows without overlap.
Trace review found the same obstruction in all four affected phone Reactor tests.

## Recorded-data readiness correction

The transport tests treated a selection event as completion of asynchronous file loading and validation.
Two CI response bodies took more than 5.6 seconds, beyond the five-second numerical assertion limit.
Other failures also showed the requested selection and an explicit loading state. Their scheduling cause was not established.
No application selection or scientific-value defect was demonstrated.
The tests now wait for the enabled selector and visible validated record, with a 30-second bound.
They check the exact requested download path before the existing numerical assertions.
Intentional missing-file and malformed-record tests retain their error paths.
A controlled 5.5-second real-response delay made the old assertion fail and the readiness helper pass.
This checks the actual completion boundary without a global timeout change or an arbitrary test sleep.

## Source paths

- [Project routes and model-choice practice](../../src/project-learning.ts)
- [Antares component decisions and energy account](../../src/antares-engineering-practice.ts)
- [Material qualification and calculated decisions](../../src/antares-material-workshop.ts)
- [Common-axis material comparison](../../src/antares-transport-comparison.ts)
- [Marathon fuel, beam, and numerical practice](../../src/marathon-practice.ts)
- [Component engineering records](../../src/component-decisions.ts)
- [Laurelin pulse learning](../../src/laurelin-learning.ts)
- [Antares viewer](../../src/antares-scene.ts)
- [Annotated SiC recipe](../../web-assets/data/antares-sic-run-recipe.txt)

## Verification boundary

Automated checks can verify arithmetic, balances, record identity, and interface behavior.
They cannot establish that a new hire understands the systems.
The audit's independent expert review and observed learner tasks remain necessary.
The recipe does not claim that a new simulation was executed during this implementation.
Phone browser emulation does not establish physical-device performance or touch accuracy.

## Local combined gate

- `node --import tsx --test --test-concurrency=1 tests/*.test.ts`: 1886 passed, none failed.
- `npm run typecheck`: passed, including contracts.
- `npm run typecheck:infrastructure`: passed.
- `npm run typecheck:boundaries`: passed.
- `npm run typecheck:tests`: passed after the fixture corrections.
- `npm run lint`: passed.
- `npm run build`: passed. Existing large-chunk warnings remain.
- `npm run check:site`, `npm run check:assets`, and `npm run check:gltf`: passed.
- `git diff --check`: passed.
- Focused production-build browser suite: 31 passed; one desktop context-image check failed.
- New route and component-lesson Axe checks: no violations on desktop or phone.
- Reopened desktop and phone captures: no horizontal overflow; the dark-metal assembly remains visible.

The focused browser command covered `project-learning`, `antares-onboarding`, `antares-processes`,
`antares-rendering`, `antares-comparison`, `laurelin-learning`, and `marathon-practice`.
All new learning and interaction checks passed.

The original desktop WebGL-recovery PNG check failed on Mac and Linux.
A controlled probe found identical GPU color bytes before and after context restoration.
All 1,911,600 bytes matched. The buffer contained rendered geometry.
A capture after the render call also matched a capture in the queued microtask.
The PNG difference came from the compositor capture path, not the restored scene.
The regression now compares each GPU color byte with exact equality and no tolerance.
It requires a new default-framebuffer capture after restoration, equal positive dimensions,
the expected byte count, and more than 20 distinct colors. It retains both PNG attachments.
No application rendering change was necessary. The corrected test passed on desktop and phone.
A negative control disabled capture after context loss. It failed the new fresh-capture assertion as expected.
Test typecheck, project lint, and diff checks passed. Release still requires the isolated Linux CI gate.

After the corrections, the full Antares browser file passed all 68 desktop and phone checks.
The three adjacent phone Reactor flows passed. The header regression passed on both layouts.
The six updated documentation checks passed on both layouts.
The final test typecheck passed. The complete Linux CI gate remains required before release.

Local logs and captures are in `output/antares/telos-*`.
They are verification evidence, not part of the application or a claim of learner competence.
