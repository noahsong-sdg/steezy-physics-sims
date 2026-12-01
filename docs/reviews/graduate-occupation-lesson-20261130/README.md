# Prescribed radiation in Tutorial 3

Date: 30 November 2026.

## Gap and cause

The thermal tutorial explains photon escape and energy conservation, but not absorption and stimulated population changes.
The newly checked multilevel rate terms therefore have no linked learner derivation.
In simple terms, the learner can see a numerical result without the equation that explains it.

## Change and rationale

Extend the existing radiation section of Tutorial 3.
Define photon occupation, statistical weights, and directed radiative rates.
Derive the two-state upper fraction from stationary upward/downward balance.
Explain the zero-occupation and strong-radiation limits and equal-temperature Boltzmann control.
Keep prescribed radiation distinct from a solved field and escaped power.
Use decay rate rather than photon frequency when referring to Einstein A.

The numbered tutorial metadata selects document 03, rendered by `scripts/understanding-page.mjs` into tutorial-03.html.
Native answer disclosures retain the existing learning interaction.
This is the smallest coherent teaching change: it joins the rate derivation, evidence, and prediction questions next to the existing thermal account.
It requires no second course, renderer, or progress system.
The source links include the published Einstein-rate derivation and the retained 39-case study.

## Checks and adjacent invariants

`./node_modules/.bin/tsx --test tests/radiation-learning.test.ts` passes both tests.
`./node_modules/.bin/playwright test e2e/radiation-learning.spec.ts` passes all four desktop and phone cases.
Checks cover initially closed answers, visible worked reasoning after opening, evidence links, horizontal fit, and uncaught page errors.
`npm run typecheck`, `npm run typecheck:infrastructure`, `npm run build`, and `npm run check:site` pass.
The build retains its existing large-chunk warning.
`git diff --check` passes.

The two worked limits use negligible collisions; their conditions remain explicit.
The equilibrium control requires a supplied Planck field at the electron temperature; it is not asserted for a vacuum slab.
No simulation calculation, persisted data, external-data permission, or solver input changes.
The active 2048-cell study is not used as completed evidence.
Actual learner mastery, human scientific review, physical transport validation, and quantitative app radiation-loss admission remain open.
Full ASD-STE100 compliance has not been independently established.
