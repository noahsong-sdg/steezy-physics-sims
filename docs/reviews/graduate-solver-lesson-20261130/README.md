# Population-balance solver lesson

Date: 30 November 2026. Status: renderer and desktop/phone checks pass.

The occupation lesson explained rate terms but did not explain why optimizer
termination can still leave a failed physical balance. The bounded reference
provides a concrete example: successful termination with residual about 0.943.
In simple terms, the calculation stopped while incoming and outgoing rates
were still far apart.

Tutorial 3 now derives R=(I-O)/(I+O) and I/O=(1+R)/(1-R), links the retained
failure evidence, and requires predictions before opening the answers.
It distinguishes normalization, rate balance, parameter bounds, and energy
checks. A continuation result does not imply uniqueness or time stability.
An unseen residual case requires a separate explanation.
This uses the existing tutorial and disclosure controls; no additional course
or learner-progress system is needed.

Checks:

- `./node_modules/.bin/tsx --test tests/radiation-learning.test.ts`: 3 pass.
- `./node_modules/.bin/playwright test e2e/radiation-learning.spec.ts`: 6 pass,
  including desktop and phone answer opening, evidence links, overflow, and
  page-error checks.
- `npm run typecheck` and `npm run typecheck:infrastructure`: pass.
- `npm run build` and `npm run check:site`: pass, with the existing chunk warning.

The first new renderer fixture used a shortened revision, which the source-link
renderer correctly rejected. The fixture now supplies the exact commit revision;
all three renderer tests pass. This was a test-input error, not a renderer defect.

No numerical model, saved-run schema, or external-data permission changes.
These checks establish working access to the exercise, not learner mastery,
independent human scientific review, or physical validation.
