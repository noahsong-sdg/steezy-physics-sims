# Rarefaction and collisionless wall-loss lesson

## Problem and change

Tutorial 3 explains Maxwellian crossing moments but did not connect gas loss to changing kinetic applicability.
A learner could confuse a closed energy balance with a supported incident velocity distribution.
In simple terms, correct accounting does not prove that the assumed gas state exists.

The existing thermal tutorial now adds two linked sections under the wall-energy material.
They explain bulk Kn scaling, the conditional operating-inventory result, and the collisionless cylinder reference.
The lesson contains closed prediction panels, a worked comparison, and a three-step spatial-overlap derivation.
It also asks for an unseen aspect-ratio prediction and a diagnosis of a wrong wall law with passing conservation checks.
The source and evidence links distinguish published transport inputs from conditional numerical calculations.

The build reads the existing tutorial Markdown and renders it through `understandingPage` into `tutorial-03.html`.
No separate course, learner-progress store, or numerical app coupling was added.
This keeps the new material beside the equations whose applicability it examines.
It avoids requiring the learner to find a separate course to understand the wall assumptions.
Actual learner assessment remains open.

## Phone layout correction

The first rendered three-column comparison table clipped its final header on the phone viewport.
The table could scroll internally, so the existing whole-page overflow check did not detect the problem.
In simple terms, the page fit the screen while part of the table did not.
The final table uses two columns with a named row for each model and quantity.
This preserves the values and avoids a global table-style change.
The browser regression now checks the table's scroll width as well as page width.
Both final screenshots were inspected and show readable, complete table columns.

## Separate test type correction

The extra test typecheck exposed an existing error in `tests/equation-plots.test.ts`.
The batch sample array inferred element type `0 | 8`; its sum reducer needs a general numeric accumulator.
In simple terms, sums can be numbers other than zero or eight.
Commit `af43e90` annotates the sample array as `number[]`.
One collection annotation fixes both reducers without casts or numerical changes.
The existing sample-variance regression and the test typecheck pass.

## Verification

- `npx tsx --test tests/equation-plots.test.ts tests/wall-energy-lesson.test.ts tests/guide-concepts.test.ts`: 20 tests pass.
- `npx playwright test e2e/wall-energy-lesson.spec.ts`: four tests pass across desktop and phone.
- `npm run typecheck`: passes.
- `npm run typecheck:infrastructure`: passes.
- `npm run typecheck:tests`: passes after the separate numeric-array annotation.
- `npm run build`: passes with the existing chunk-size warning.
- `npm run check:site`: passes.
- `git diff --check`: passes.

The browser checks cover visible MathML, initially closed answers, answer activation, numeric cells, evidence links, table width, page width, and runtime errors.
No page runtime errors were observed in the four final checks.
Screenshots remain in `output/graduate-rarefied-wall-lesson-20261130/desktop.png` and `phone.png`.
The final browser run follows the two-column layout correction.
These checks establish access to the lesson, not learner mastery or physical validation.

## Evidence and remaining work

Read [Tutorial 3](../../UNDERSTANDING-MASS-SPINNER-03.md#rarefied-wall-loss).
The linked [operating-inventory screen](../graduate-wall-operating-20261130/README.md) and [collisionless reference](../graduate-ballistic-wall-20261130/README.md) retain their physical limits.
A supported spatial collision/wall model and intermediate-density comparisons remain open.
The numerical reference remains separate from the live thermal controls.
