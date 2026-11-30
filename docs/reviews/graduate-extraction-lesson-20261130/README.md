# Extraction evidence in Tutorial 4 — 30 November 2026

## Learning change

Tutorial 4 now connects continuous collection to the retained finite-region and wall-capture studies.
The exercise starts with a prediction, derives separate species accounts, and distinguishes steady rates from accumulated startup counts.
A hidden results table compares purity, recovery, product rate, gas inventory, and wall loss.
A second hidden answer explains relative loss, percentage points, actual residence time, and cylindrical geometry.
The continuous-collection section now appears in the existing contents list.
No separate course or navigation branch was added.

The exercise keeps normalized numerical studies separate from physical production and company performance.
The published source is [Zweben, Gueroult and Fisch, Plasma mass separation](https://w3.pppl.gov/~fisch/fischpapers/2018/Zweben_PMF_POP18.pdf).
The paper was reopened on 30 November 2026.
Its introduction and sections III–IV discuss physical and technical limits; it does not validate our isotope-device scenarios.
The project study links identify the numerical evidence and its scope separately.

## Renderer change

The reader previously required every displayed equation to have a registered plot and derivation.
An explanatory equation without a plot therefore failed the build.
In simple terms, the renderer treated every equation as an interactive control.

The new explicit `math-static` fence renders explanatory equations with KaTeX and MathML at build time.
It uses a focusable, labelled region and the existing reader visual style.
The ordinary `math` fence still requires its registered plot marker.
This preserves existing controls instead of attaching an unrelated plot to the new equations.
No additional client-side math library or simulation engine is loaded.

Phone inspection found that the initial single-line equations needed horizontal scrolling.
The final equations use aligned lines and fit the phone viewport.
The two-column comparison table also fits the phone viewport.
Saved scored practice questions and the course edition remain unchanged.
The new exercise uses self-check answers, not an automatic claim of learning completion.

## Verification

The focused unit command passes 14 tests:

`tsx --test tests/extraction-evidence-lesson.test.ts tests/numbered-tutorials.test.ts tests/marathon-course.test.ts`

These checks cover rendered math, evidence-table values, hidden answers, source links, existing tutorial controls, and saved/stale course records.
The browser command passes four tests across desktop and phone:

`playwright test e2e/extraction-evidence-lesson.spec.ts e2e/open-flow-lesson.spec.ts`

It checks contents navigation, disclosure controls, table/equation width, evidence links, page errors, and adjacent interactive collection equations.
Final phone screenshots were inspected for the results table and aligned equations.
Desktop screenshots were also retained.

- [Phone results](../../../output/extraction-lesson-phone.png)
- [Phone equations](../../../output/extraction-equations-phone.png)
- [Desktop results](../../../output/extraction-lesson-desktop.png)
- [Desktop equations](../../../output/extraction-equations-desktop.png)

`npm run typecheck`, `npm run typecheck:infrastructure`, and `npm run typecheck:tests` pass.
`npm run build`, `npm run check:site`, and `git diff --check` pass.
The build retains its existing large-chunk warning.
No deployment was performed.

## Acceptance limit

This adds evidence for part of G-10, the graduate learning sequence.
It does not establish graduate-project acceptance or a successful learner assessment.
Actual learner explanations, independent technical review, and physical device validation remain open.
