# Antares polish release review

## Scope

This candidate applies the existing menu/layout polish to the published Pages lineage.
It does not add the graduate accelerator study. That study has a separate evaluation plan.

## Problems, causes, and fixes

### Camera framing and reset

The initial camera fit could become stale after a layout resize. Orbit damping could also move the view after reset.
The old scene fitted once and reused one bounding box around separated parts.
In simple terms, the camera kept an old frame size and retained some drag motion.
The change fits part bounds and refits after resize until the viewer moves the camera.
Reset clears damping before setting the home position.
This preserves deliberate camera movement while making automatic framing respond to the actual canvas.
A fixed camera distance would not work across phone and desktop frame shapes.
The full phone run also exposed a zero-size ResizeObserver notification for a hidden subject canvas.
Dividing that size produced an invalid camera aspect. Hidden canvases now retain their last valid projection;
showing the canvas runs the normal fit. A browser regression hides and restores the canvas.
The desktop playback trace recorded progress at 0.509, but the read took 5.3 seconds and exceeded the five-second assertion.
That assertion now has a bounded 15-second timeout for software rendering. Its progress and pause requirements are unchanged.

### Model, plot, and text layout

Three adjacent narrow columns separated explanatory material from the related figures.
The new wrapper keeps the model above its calculation and plot beside the text.
Phone layouts retain reading first and place the figures below it.
The wrapper changes presentation without duplicating lesson state or physics calculations.
This is smaller and easier to verify than rebuilding each subject page independently.

### Selectors and captions

Native menus did not match the requested presentation. Separate model paragraphs repeated context.
The menu control keeps the original select as the state and change-event source.
A styled combobox adds pointer, touch, keyboard, and focus behavior.
Captions combine the model description with its scale limits.
Keeping the native value contract preserves existing lesson and machine-selection code.
The added browser checks cover selection, keyboard cancellation, labels, dynamic values, and subject navigation.
The first CI browser run exposed native popup activation through the original label.
The hidden select could consume Space even while the visible button had DOM focus.
Label clicks now prevent native activation and focus the visible control.
Clicks inside the replacement menu keep their own behavior. Tests cover separate and wrapping labels.
This keeps the original value contract and avoids competing native/custom popup states.
Screen-reader behavior still requires assistive-technology review; browser assertions alone do not prove it.

### Development snapshot

The approved snapshot list included the older HTML entry points but omitted `antares.html`.
An isolated copy therefore lacked the Antares build entry.
The fix adds that exact file and tests its copied content.
The existing stale-manifest and changed-input rejection tests remain in place.
A broad directory allowance would weaken the reviewed input boundary without a requirement.

### Repository navigation

The README linked an older site address and gave no useful directory overview.
Historical reports, source, and local output therefore had no clear navigation path.
The new README links the current site, project map, operating instructions, rendering guide, and graduate plan.
Ignore rules cover generated output and the local manifest. The dependency rule also covers a symlinked `node_modules`.
No research files are deleted. Moves require a separate reference and ownership audit.

### Dependency qualification

A fresh audit found a high-severity advisory in `ws` through Miniflare and Wrangler.
The existing targeted patch pins Miniflare's `ws` to 8.23.0 and updates the lockfile.
This avoids disabling the security gate or downgrading Wrangler across a major version.
See the [upstream advisory](https://github.com/advisories/GHSA-37g9-w4hg-h9qr).

## Release gate

Use the full repository Verify workflow to qualify the immutable publication artifact.
The small development snapshot excludes historical scientific fixtures required by the full Python qualification.
Its local checks cannot replace full-repository CI.

Check camera resizing/reset, all subject pages, menu keyboard/touch behavior, equation derivations, and model/plot synchronization.
Compare desktop and phone screenshots. Inspect public-route compatibility and old lesson links.
Do not infer physical validation or learner comprehension from software tests.
