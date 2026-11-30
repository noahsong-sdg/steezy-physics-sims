# Source-iteration lesson in Tutorial 7

## Learning gap and change

Tutorial 7 warns about rare detector scores but does not derive iteration-block means or explain source iteration.
A reader could confuse numerical updates with physical elapsed time or interpret a stable cumulative mean as convergence.
The existing Markdown reader is built by `scripts/build.mjs` through `understandingPage`.
Its static math renderer and answer disclosures already support the needed lesson format.

The added sections stay inside Tutorial 7.
They explain the stationary source-iteration equation and distinguish its update count from physical time.
They derive later block means from cumulative sums and unequal realization counts.
A numeric example shows how an old average can hide recent drift.
The lesson distinguishes a signed intermediate transport correction from a negative final physical-flux estimate.
Four prediction questions require calculations and interpretation before answer reveal.
Links connect each claim to the retained iteration, stage, and estimator studies.

This uses the existing reader and tutorial sequence rather than adding another course surface.
No solver result, progress schema, saved assessment, or simulator behavior changes.
The content does not establish actual learner performance or graduate acceptance.

## Verification

`node --import tsx --test tests/source-iteration-lesson.test.ts tests/equation-plots.test.ts tests/numbered-tutorials.test.ts` passes all 19 tests.
The focused test checks rendered math, closed answer disclosures, numeric reasoning, and evidence links.
An initial fixture used a short Git revision and failed the existing exact-revision invariant.
The corrected fixture uses the verified full revision; the public source-link rule is unchanged.

`npx playwright test e2e/source-iteration-lesson.spec.ts e2e/rare-score-lesson.spec.ts` passes four tests across desktop and phone Chromium profiles.
The new lesson's equations fit their containers and the page viewport.
Answer reveal and evidence links work, and no page errors occur.
The existing rare-score interaction and focus-return checks also pass.
These are browser behavior and layout checks; no new screenshot review is claimed.

`npm run typecheck`, `npm run typecheck:infrastructure`, `npm run build`, and `npm run check:site` pass.
The build retains its existing large-chunk warning.
`git diff --check` passes.
