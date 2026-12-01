# Antares reading and equation review

## Problem and cause

The overview used instructional sentences as subject names. The shared heading function inserted the project note on every page. Equation output was plain text, so readers could not inspect the steps behind a plot. Short prompts and controls supplied most of the reading structure.

In simple terms, the interface repeated its introduction but skipped much of the explanation between a physical process and a numerical result.

## Changes and choice

The overview names are Reactor, Materials, and Accelerator. The existing heading function inserts the supplied note only on the overview. This keeps one source for the text and one visible location.

Each reactor component and accelerator topic now has connected explanatory paragraphs. The materials chapter follows the evidence from atomic motion through reservoir energy, temperature gradients, and conductivity. The prose states what an engineer can infer and which evidence is still missing. Existing records, controls, and numerical models remain in place.

Equation buttons open a shared native dialog. Each derivation states assumptions, algebraic steps, units, interpretation, and a source. The dialog opens directly to the derivation because the workspace already contains a live plot. Duplicating that plot in the dialog would create two views of the same state. Event delegation preserves equation access after controls replace their output. Native modal behavior provides keyboard access; closing restores focus to the equation.

Reading uses a serif body, longer line spacing, bounded line length, and paragraph spacing. Controls retain their interface font. The three-panel layout and mechanical rendering are preserved.

## Review boundaries

The derivations explain generic teaching models. They do not reconstruct company dimensions, operating parameters, fuel qualification, a beam lattice, or a validated reactor. The conduction lesson distinguishes a slab without internal generation from fuel heating. The heat-engine lesson distinguishes a reversible bound from cycle performance. The attenuation lesson distinguishes uncollided particles from total flux or dose. Recorded MD remains separate from a qualified engineering property.

All inserted mathematical source strings are local constants. KaTeX emits MathML with trust disabled. Equation labels are escaped. No persisted data or migration is involved. Adjacent component selection, slider updates, charge-state controls, recorded plots, legacy links, and WebGL restoration remain covered by browser checks.

## Verification

The focused unit suite passed 9 tests. The workspace browser suite passed 12 desktop and phone tests, including keyboard opening, Escape, focus restoration, slider replacement, subject navigation, records, and rendered geometry. Desktop reading and derivation screenshots were inspected. Required typechecks, lint, build, site, asset, and glTF checks are release gates. The exact committed candidate must also pass the repository CI and deployed-byte checks before release is reported complete.
