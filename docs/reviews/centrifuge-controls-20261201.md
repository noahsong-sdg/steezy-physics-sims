# Centrifuge geometry and reading checks

## Cause and correction

At a radius of 0.22 m, `R*i/80` produced a final profile radius of 0.22000000000000003 m.
The geometry boundary check correctly rejected this radius. The solver therefore supplied an invalid wall coordinate to the display.
Use `R*(i/80)` in both reference profile producers. The final normalized coordinate is exactly one.
This correction preserves the geometry boundary check and avoids a display-only tolerance.
The regression covers five radii and a changed length through the actual solver and geometry builder.

Plot selection, controls, and physical time remain separate inputs.
The new reading text identifies normalized density, isotope percentage, collection scans, derived thermal fields, and separate references.
The two coupled views now preserve physical time and pause state when you switch between them.
They use the same accepted result. Reference views retain their display restart.
No solver physics changes with the view selection.

## Checks

- `npm exec tsx -- --test tests/fuel-centrifuge-ui-v44.test.ts tests/fuel-centrifuge-geometry-v44.test.ts tests/fuel-learning.test.ts tests/fuel-playground-integration-v47.test.ts tests/guide-views.test.ts`: 97 passed.
- `npm run typecheck`: passed, including the contracts configuration.
- `npm run typecheck:infrastructure`: passed.
- `npm run typecheck:tests`: passed.
- `npm run typecheck:boundaries`: passed.
- `npm run lint`: passed.
- `npm run build`: passed. The existing large-chunk warning remains.
- `npm run check:site`: passed. This check does not establish browser behavior.
- Python `unittest discover -s scientific/reactor-engineering -p 'test_electron_*.py'`: 10 passed. An existing CSV reader reports a resource warning.
- Reopened all six precision results and logs. Their hashes match the retained receipt.
- Verified 17862 pinned science inputs and recalculated all 12 comparisons.
- Tutorial scattering exercise: desktop and phone browser checks passed, including the new precision assessment.
- Four gas views: desktop and phone browser checks passed.
- Geometry controls: desktop browser check passed. The first phone run reached all assertions but exceeded 120 seconds during screenshot capture.

The geometry test now permits 240 seconds for three complete software-rendered geometry rebuilds and screenshot capture.
A second phone run exceeded the 30-second result wait during a geometry rebuild.
The geometry regression now uses one device pixel per CSS pixel on both viewports.
This limits software-rendering cost while retaining phone layout and all 3D assertions.
The separate four-view phone check retains the normal device pixel ratio.
Production behavior does not change.
The final geometry test passes on desktop and phone: 2 passed in 3.5 minutes.
Together with the four-view and tutorial checks, all six selected browser checks pass.
Read `/tmp/centrifuge-controls-final.log`, `/tmp/centrifuge-browser-final-v2.log`, and `/tmp/centrifuge-lesson-browser.log` for exact test names.
The earlier phone timeouts remain recorded above. They are not physics failures or device performance measurements.

## Science scope

Read the [precision extension](graduate-activation-scattering-20261201/README.md#option4-precision-extension).
The option4 cut and step checks pass for both backings.
Livermore convergence, material validation, and recipient-depth thermal replay remain open.
App admission remains false.
