# Thermal tutorial: local wall energy

## Change

Tutorial 3 now explains wall crossing, boundary energy, wall mechanical work, and wall-frame heat.
The existing build reads this Markdown into `tutorial-03.html`.
The new material remains under the existing heat-flow section.
It adds no separate course or progress store.

The numerical reference previously had no corresponding learner exercise in this tutorial.
The new lesson derives the crossing-weighted energy and separates heat from mechanical work.
It includes a prediction, a worked energy table, and direct evidence links.
It states that physical surface coefficients and conservative live coupling remain unresolved.
No simulation model changes.

## Verification

`npx tsx --test tests/wall-energy-lesson.test.ts tests/guide-concepts.test.ts` passes all eight tests.
The lesson test checks rendered equations, the hidden answer, independently calculated table values, and physical scope statements.
`npx playwright test e2e/wall-energy-lesson.spec.ts` passes both desktop and phone cases.
Browser checks cover visible equations, the answer disclosure, evidence links, page width, and runtime errors.
Both screenshots were inspected. Text and table remain readable.
Copies are in `output/graduate-wall-energy-lesson-20261130`.

The first broader unit run failed on unchanged Tutorial 7 coolant content.
Its test assumed every source lesson section must link to live source or target controls.
The coolant derivation explicitly describes offline engineering scenarios.
The corrected test checks its two conservation equations, interpretation, prediction disclosure, and engineering derivation link.
This keeps the offline boundary explicit instead of adding a misleading live-control link.

`npm run typecheck`, `npm run typecheck:infrastructure`, `npm run build`, `npm run check:site`, and `git diff --check` pass.
The existing build chunk-size warning remains.
The browser checks use the local built app. No deployment occurred.
Learner mastery and human physics review remain open.
