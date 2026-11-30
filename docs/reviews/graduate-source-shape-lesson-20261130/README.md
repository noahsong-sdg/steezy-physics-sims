# Point-source representation lesson

## Problem and change

A point coordinate can look like a resolved point source to a learner.
The native mapping audit shows that this solver distributes emission over a finite cell/mesh region.
Total source normalization does not preserve the point's spatial shape.
The course needs to explain this distinction before a learner interprets a smaller mesh as a more accurate detector result.

[Tutorial 7](../../UNDERSTANDING-MASS-SPINNER-07.md) now derives the local box volume, 4h³, and its center position, y=-h/2.
It separates source-representation error from inadequate track sampling.
Three prediction questions ask about volume scaling, track coverage, and the limits of logged/control agreement.
The answers stay in a closed disclosure until the learner opens it.
Links lead to the native source-mapping audit, local mesh study, and declared coverage protocol.

The lesson uses the existing tutorial renderer and document navigation.
It adds no separate course route, numerical model, or app result.
This small addition explains an observed model boundary without implying a passed convergence test.
The numerical h value is explicitly a resolution setting, not a measured source radius.

## Evidence and checks

- `npx tsx --test tests/source-iteration-lesson.test.ts`: four tests pass.
- `npx playwright test e2e/source-iteration-lesson.spec.ts --workers=1`: eight tests pass on desktop and iPhone 13 Chromium viewports.
- Prediction answers open, evidence links have the expected targets, no page errors occur, and the page has no horizontal overflow in those tests.
- `npm run typecheck`, `npm run typecheck:infrastructure`, `npm run build`, and `npm run check:site`: pass.
- `git diff --check`: pass.

The existing large-chunk warning remains.
These checks verify rendering and disclosure behavior, not learner mastery or physical validation.
The coverage campaign is still running when this lesson is checked; no coverage result is claimed by the new section.
