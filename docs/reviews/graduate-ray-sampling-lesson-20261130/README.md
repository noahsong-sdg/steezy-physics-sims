# Integration rays in the existing learning flow

## Problem and cause

Tutorial 7 explains detector statistics and source iteration without distinguishing the two source roles clearly.
A reader can interpret integration rays as physical neutron histories.
The same ambiguity can make reflected integration tracks appear to violate a physical vacuum boundary.

The native dispatch selects PRNG or randomized Halton samples for numerical ray position and direction.
This numerical source remains separate from the physical neutron source.
The native vacuum path resets incoming angular flux while retaining the integration track.
The [boundary assessment](../graduate-steel-ray-start-20261130/README.md) records that path and its limits.

## Change and reason

Add one section to Tutorial 7 through its existing Markdown reader.
Explain physical histories, integration rays, both source roles, randomized sampling, and vacuum handling.
Add three prediction questions with answers in a closed disclosure.
Link the native assessment and the primary OpenMC guide.

This local addition resolves the conceptual gap without another course route or learner-progress format.
It does not assert that randomized Halton sampling improves this model.
The separate controlled study must establish its measured effect.
No simulator setting or physical result changes.

## Verification

- `node --import tsx --test tests/source-iteration-lesson.test.ts tests/equation-plots.test.ts tests/numbered-tutorials.test.ts`: 20 tests pass.
- `npx playwright test e2e/source-iteration-lesson.spec.ts e2e/rare-score-lesson.spec.ts`: six tests pass across desktop and phone Chromium.
- `npm run typecheck`: pass.
- `npm run typecheck:infrastructure`: pass.
- `npm run build`: pass, with the existing large-chunk warning.
- `npm run check:site`: pass.
- `git diff --check`: pass.

Browser checks cover answer reveal, evidence links, page width, and adjacent equation and rare-score behavior.
The unit check also confirms the initial closed answer state and the physical distinctions in the rendered reader.
These checks do not establish actual learner performance or graduate acceptance.
