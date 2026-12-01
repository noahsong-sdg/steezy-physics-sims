# Radiation reasoning in Tutorial 3

Date: 30 November 2026.

## Gap and cause

The thermal tutorial discusses energy closure and invalid electrical approximations.
It does not explain absorption and later emission, or why an energy-conserving radiation calculation can fail spatial convergence.
A learner can therefore equate emitted light with cooling, or numerical conservation with accuracy.

## Change and execution path

Add the explanation and prediction exercise to the existing Tutorial 3.
Derive optical depth for a uniform path, distinguish first-flight survival from eventual escape, and explain cancellation of internal energy transfers.
Use the committed surface-grid case to show a closed energy ledger alongside failed spatial convergence.
Explain physical-volume weighting and test it with a two-cell example.
Retain an unseen nonuniform-column exercise and the limits on transfer to a cylindrical device.

The numbered tutorial metadata selects document 03.
`scripts/understanding-page.mjs` renders its Markdown and native answer disclosure into tutorial-03.html.
Existing Docs navigation exposes the section without a new course or progress system.
This location keeps the radiation account next to the electron and heavy-particle energy balances.
A separate course would duplicate the existing learning path.

## Verification and review

`./node_modules/.bin/tsx --test tests/radiation-learning.test.ts` passes one test.
`./node_modules/.bin/playwright test e2e/radiation-learning.spec.ts` passes both desktop and phone cases.
These checks cover answer disclosure, evidence links, horizontal fit, and uncaught page errors.
`npm run typecheck`, `npm run typecheck:infrastructure`, `npm run build`, and `npm run check:site` pass.
The build retains its existing large-chunk warning.

The worked numbers come from the committed 128/256-cell comparison, not the active fine-mesh run.
They retain the original dimensionless normalization and failed acceptance decision.
The lesson does not change app calculations, persisted data, or network behavior.
Actual learner assessment, independent scientific review, and physical radiation-loss admission remain open.
This prose uses plain technical language; full ASD-STE100 compliance is not independently established.
