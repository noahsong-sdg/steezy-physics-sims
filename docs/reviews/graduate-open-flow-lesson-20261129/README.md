# Continuous collection learning review

## Change and cause

Tutorial 4 explained batch cuts, cascade routing, and pumping. It did not derive the feed, product, and tails inventory account or the angular momentum removed during collection. Thus a learner could confuse batch yield with continuous production or assume that fixed torque means fixed speed.

The lesson now adds two prediction questions, worked answers, four-step derivations, and interactive plots. It uses the existing equation viewer rather than a separate course or solver. This keeps the explanation beside the existing collection material and preserves one navigation path.

## Physics and limits

The inventory account uses constant specified atom flows and no other loss. It stops when the vessel would have negative inventory; it does not clip the result to zero or predict outlet rates. The worked example includes incoming light atoms in the recovery denominator. Its product purity is 20%, integrated recovery is approximately 45.45%, and average product rate is 20 atoms/s.

The momentum reference assumes fixed inertia, nonrotating feed, linear drag, and uniform removal. Its stationary speed follows from applied torque balanced by drag and outlet momentum. Without drag or removal, a nonzero drive has no finite stationary speed. Zero drive and zero drag do not select a unique stationary speed either.

These are analytic teaching references. They do not admit the offline open-flow solver as a device model. The lesson links the numerical inventory, momentum, and thermal studies and their unresolved phase and transport assumptions. Actual learner assessment and independent human review remain open.

## Checks

- `npx tsx --test tests/equation-plots.test.ts`: 11 tests passed. The first run failed the expected linked-equation count because the two new equations changed 23 to 25. The count was corrected to 25; the complete test then passed.
- `npx playwright test e2e/open-flow-lesson.spec.ts`: desktop and phone cases passed. Checks include plot values, depletion, drag-free behavior, rendered derivations, focus return, disclosures, evidence links, page errors, and horizontal overflow.
- `npm run typecheck`: passed.
- `npm run typecheck:infrastructure`: passed.
- `npm run build`: passed with the existing chunk-size warning.
- `npm run check:site`: passed.
- `git diff --check`: passed.

Four retained desktop/phone dialog screenshots were inspected. Equations and text were readable, without horizontal clipping. Phone dialogs use vertical scrolling. Screenshots and the build log are in `output/graduate-open-flow-lesson-20261129/`.

This evidence supports part of G-02 and G-10 for S-01. It does not complete either requirement or establish learner mastery, physical applicability, or experimental agreement.
