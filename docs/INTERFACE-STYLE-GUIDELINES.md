# Interface style brief

A portable brief for agents designing scientific interfaces, plots, documentation, and interactive lessons. The preferences below come from user feedback; the centrifuge layout is a concrete application. Carry the principles into other projects without copying machine-specific labels or imposing this project's palette.

## Explicit user preferences

### Calm, distinctive, readable

- Give the interface a considered visual identity. Avoid generic gray rectangular buttons, banal typography, and borders around everything.
- Use softer corners, restrained tonal variation, purposeful linework, and typography with character. Keep labels and numbers easy to read.
- Use spacing, alignment, weight, and grouping to establish hierarchy. A line should explain a boundary or relationship, rather than decorate every element.
- Make primary actions recognizable and secondary actions quieter. Hover, focus, active, disabled, and selected states must remain distinct.
- Keep the apparatus visually clear. Put explanatory prose where readers choose to read it, rather than floating it over the scene.

### One understandable simulation

- Present one unified physical run when the underlying mechanisms are coupled. Avoid asking users to choose overlapping “views” that appear to be different simulations.
- Show complementary field and tracer layers together when they explain the same accepted state. Remove redundant display selectors.
- Every visible control must change a meaningful physical input, presentation property, or useful inspection. Remove useless probe widgets and duplicate readouts.
- Make exact numerical entry discoverable. Explain what an input changes and whether it starts, continues, or edits a run.
- Preserve useful scene picking and plot inspection where they help answer a physical question.
- Make failure states understandable and give users a clear next action.

### Workspace and live readouts

For the centrifuge workspace, these are explicit layout requirements:

- Use a fourth right-hand tab named **Learn**, after Controls, Plots, and View, to read the existing machine documentation and tutorials beside the simulation.
- Keep one coupled transport simulation as the live run. Retain equilibrium references only where they help interpret a plot; remove the primary gas-mode selector.
- Show the gas field and tracers together. Remove the gas-display selector and redundant probe-radius widget/readout.
- Let users resize the right-hand inspector horizontally. Provide sensible bounds, keyboard operation, and a usable phone layout.
- Put gas rim speed, axis light-species fraction, and tungsten liner temperature in the playback footer next to Play and Cut power.

For another application, translate these into a clear place for the objective, one coherent live state, an adjustable analysis area, and relevant telemetry beside playback.

### Plots that explain the physics

- Use explicit, meaningful plot titles, axis labels, species names, units, and time/state labels. Connect plot results to the controls that change them.
- Keep low-abundance species legible. Where separate axes are needed, label each species and axis clearly; do not silently rescale curves or imply equal magnitudes.
- Make comparisons intentional. Do not repeat a compare/equilibrium section beneath every plot.
- Clearly distinguish a live trajectory, an endpoint, an equilibrium reference, and a visual display clock.
- Make the observation and its physical interpretation easy to find. More curves and more controls are useful only when they answer another question.

### Connected teaching and documentation

- Integrate guided courses into existing Docs and tutorials. Avoid parallel destinations that duplicate the same learning material.
- Make a table of contents visibly read as a table of contents, with an explicit label, clear grouping, and consistent section names.
- Lead with the question, prerequisites, and expected observation. Connect derivations, symbols, units, approximations, and limiting cases.
- Ask for a prediction before revealing an answer. Connect exercises to published evidence and explain what that evidence supports.
- Use confident, human scientific prose. Avoid robotic fragments, boilerplate disclaimers, and repeated caveats on controls.

### Renders and animation

- Use detailed metallic assemblies, dark backgrounds, rim lighting, and close component views where they suit the apparatus. Lighting must reveal construction.
- Use plausible geometry and materials. Changing physical dimensions must preserve a coherent assembly.
- Connect animation to simulation runs and accepted results. Make transport, collection, and component relationships easy to inspect.
- Explain the display clock and distinguish illustrative particles from resolved physical trajectories.

### Honest scientific presentation

- Separate verified facts, calculation, assumption, and inference. Numerical convergence or a conservation check does not establish experimental validation.
- Put scientific scope and limitations in one **Scope & Trust** location: what this solves, numerical verification, omitted physics, and measurements needed for calibration.
- Keep labels concise while retaining distinctions necessary to interpret a result. Do not conceal a materially different scale, physical quantity, or reference state.
- Preserve exact input, source, data, and code provenance in exports. Keep raw hashes and internal implementation/audit flags out of the public interface.
- Treat realistic rendering as an explanation of geometry or state, never as evidence of physical accuracy.

### Writing and handover

- Use clear, active scientific prose. Earlier ASD-STE100 requests were superseded by the current human editorial voice; do not reintroduce aircraft-manual phrasing.
- Explain a fix through the problem, technical cause, plain-language cause, correction, and reason for choosing it. Keep the explanation proportionate.
- Status memos must explain what we know: topic coverage, depth, simulation fidelity, engineering decisions supported, evidence, and unresolved limits. A list of software changes is insufficient.
- Keep workflow proportionate to a personal project. Preserve unique results, use focused commits, and distinguish implemented, tested, committed, and deployed states.

## Design choices, not universal mandates

These are current project applications of the preferences, rather than additional user requirements:

- Atom Planetarium uses shared design tokens, Michroma for headings, Space Grotesk for prose, UI, and numerals, a dark ground, and restrained copper accents. Reuse the project's existing fonts and tokens; another project can satisfy the same preferences with its own coherent system.
- Transparent secondary buttons, tonal primary actions, and soft corners are ways to reduce repetitive boxed controls. Choose exact radii, weights, and contrast after seeing the real interface.
- A desktop separator can use pointer dragging, arrow-key steps, and minimum/maximum width controls. A stacked phone inspector can be clearer than squeezing the desktop split onto a small screen.
- Footer height should follow its content so telemetry and controls remain readable when they wrap. Specific pixel values are implementation details, not style rules.

## Review the actual experience

- Check the interface on desktop and phone with real content and accepted simulation results.
- Operate it with a pointer, touch-sized targets, and keyboard focus. Verify tab order, accessible names, selected states, resizing, and visible focus.
- Check overflow, long labels, small species signals, wrapped footers, plots, equations, navigation, and failure recovery.
- Confirm that the visible scene, plots, controls, and telemetry describe the same accepted physical state.
- Distinguish what was implemented, exercised, visually inspected, and scientifically validated when reporting completion.

## Copy-and-paste agent prompt

> Follow this interface brief: make the experience calm, readable, and distinctive, with considered typography, softer buttons, restrained color, and purposeful lines. Keep prose out of the simulation scene; give the objective a clear home. Present one coherent coupled run, meaningful controls, complementary visual layers, readable plots with honest scales, and relevant telemetry beside playback. Make the analysis area adaptable and keyboard accessible. Integrate lessons into existing documentation with a clear table of contents. Keep scientific limitations in one Scope & Trust location, preserve exact provenance in exports, and distinguish inference from validation. Reuse the host project's design system; specific fonts, colors, and centrifuge labels are examples unless explicitly requested. Check the real interaction on desktop and phone, and report what was actually verified.
