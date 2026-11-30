# Finer-mesh learning update

Date: 2026-11-30.

## Learning gap and change

Tutorial 3 explains shared mesh error with the original 16/32-cell result.
It did not include the completed 64/128 follow-up or its separate profile failure.
The existing agreement lesson now links directly to that retained evidence.
The new prediction question gives mean, local-profile, and power changes for tau=1, theta=1, q=0.1.
The learner must identify that the local population criterion fails while mean and power criteria pass.
The answer remains hidden until the learner opens the existing answer control.
This extends the current Docs tutorial without a separate course surface.
It connects a real retained numerical failure to the existing error-analysis lesson.

The stated numerical values are rounded from the completed finer-spatial summary.
The exact results remain in `docs/reviews/graduate-three-level-native-20261130/fine-spatial-summary.json`.
The lesson does not change any scientific result or admit quantitative radiation loss in the app.

## Checks

- `tsx --test tests/radiation-learning.test.ts`: all four tests pass.
- `playwright test e2e/radiation-learning.spec.ts`: all eight desktop/phone checks pass.
- `npm run typecheck`: passes.
- `npm run typecheck:infrastructure`: passes.
- `npm run build`: passes with the existing large-chunk warning.
- `npm run check:site`: passes.
- `git diff --check`: passes.

The updated checks verify the failed-profile explanation and its evidence link.
Browser checks verify hidden answers, answer visibility after opening, no horizontal overflow, and no page errors.
These checks do not establish independent learner mastery or scientific human review.
