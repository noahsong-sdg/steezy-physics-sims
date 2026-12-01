# Finite-window rate lesson review

Date: 30 November 2026.

Tutorial 6 now connects electron-distribution reasoning to finite collision-data coverage.
The lesson derives the Maxwellian window-rate integral from the energy density and electron speed.
It gives a prediction question, a closed answer, an analytic integration exercise, and links to retained evidence.
It distinguishes quadrature agreement, interpolation sensitivity, missing contributions, and physical accuracy.
It does not supply missing collision values or change the live plasma model.

The initial renderer test found that the new heading lacked a contents entry.
The reader assigns section anchors from the existing topic registry.
The new section was absent from that registry, so readers could not use its contents link.
Adding one topic entry supplies both the anchor and link through the current rendering path.
This avoids a separate navigation mechanism and preserves the reader's existing behavior.

The initial test fixture also used a short Git revision, which the publication-link guard rejects.
The corrected fixture uses the complete existing revision.
No publication guard was changed.

The following checks pass:

- `npx tsx --test tests/electron-window-lesson.test.ts tests/electron-energy-lesson.test.ts tests/numbered-tutorials.test.ts`: eleven tests.
- `npx playwright test e2e/electron-window-lesson.spec.ts e2e/electron-shape-lesson.spec.ts`: four desktop/phone checks.
- `npm run typecheck` and `npm run typecheck:infrastructure`.
- `npm run build` and `npm run check:site`.
- Working and staged diff checks.

Browser checks cover contents navigation, equation visibility, answer expansion, evidence links, horizontal overflow, and page errors.
The existing distribution lesson also passes with the added equation.
The build retains the existing bundle-size warning.
No deployed-site check, actual learner assessment, or independent scientific review is claimed.
The separate scientific convergence campaign remains active with fixed source identities.
