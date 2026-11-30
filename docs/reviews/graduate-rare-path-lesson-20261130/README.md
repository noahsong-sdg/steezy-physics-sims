# Rare-path lesson in Tutorial 7

## Problem and cause

The tutorial explains cumulative means, block means, and source iteration.
It does not connect a rare integration path to several later source updates.
A learner can therefore mistake a numerical score cluster for a physical pulse.
The retained flux-origin study now provides a concrete example.

## Change

Extend the existing Tutorial 7 transport section.
Explain the source-connected path, the next scattering-source update, and the later detector contribution.
Link directly to the retained ray and source-equation audits.
Define the largest-score share for nonnegative scores with a positive total.
Separate that diagnostic from confidence intervals and independent sample counts.
Explain why more inactive iterations alone do not establish rare-path sampling.
Add three prediction questions with closed answer disclosures.

This location keeps the derivation, failed evidence, and prediction exercise together.
It uses the existing Docs and tutorial renderer without another course or progress system.
The change does not admit unqualified simulation results into app calculations.
It does not establish learner mastery or formal ASD-STE100 compliance.

## Execution path and checks

The numbered tutorial metadata selects Tutorial 7.
The build renders docs/UNDERSTANDING-MASS-SPINNER-07.md through scripts/understanding-page.mjs.
Evidence links resolve against the exact source revision used by that renderer.
The built page remains tutorial-07.html.
Existing static equations and earlier answer disclosures remain intact.

The new unit test initially supplies a short revision ID.
The renderer correctly rejects it; the test now uses the full evidence commit ID.
No renderer behavior changes.

`npx tsx --test tests/source-iteration-lesson.test.ts` passes all three tests.
`npx playwright test e2e/source-iteration-lesson.spec.ts` passes all six desktop and phone checks.
The browser checks cover answer opening, evidence links, horizontal fit, and uncaught page errors.
`npm run typecheck`, `npm run typecheck:infrastructure`, `npm run build`, and `npm run check:site` pass.
The build retains its existing large-chunk warning.
`git diff --check` passes.

The separate 20000-ray transport campaign remains live at this review.
Its results are not claimed by this teaching change.
