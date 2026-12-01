# Live run and equilibrium reference

Review date: 1 December 2026.

## Problem and cause

The view selector changed the state supplied to the scene and radial plots.
The equilibrium choice used the final speed of a separate uniform-inertia calculation.
It could replace the live distribution and reset playback.
In simple terms, the menu changed the calculation on screen, which made direct comparison difficult.

## Change and reason

The app now uses one live coupled run. Show equilibrium reference adds dashed curves and distribution rings.
The reference uses the sampled neutral rotation speed, the same species inventories, and the sampled mean gas temperature.
Each ring encloses 1/7 to 6/7 of one species at ideal equilibrium.
The separation history calculates the reference at each physical time.

The checkbox keeps the selected time, playback state, camera, accepted result, and solver inputs.
Old equilibrium, spin, and flow links open the live run and retain their saved time and current events.
A reference action cannot bypass a failure stop. The tutorial example uses the same overlay control.

An existing CSS rule hid all playback labels. It also hid the new checkbox inside its label.
A specific checkbox style restores the label and click area without changing other playback controls.

This change keeps the established solver and accepted history.
A separate reference run would require time alignment and could compare different drive histories.
An overlay gives the required comparison with fewer controls and no new physical equations.

## Limits

The reference assumes a uniform temperature. It excludes spatial temperature differences and does not calculate settling time.
It is a conditional ideal comparison, not a measured result or the predicted final state.
The dashed 3D rings belong to the 3D sample display. The gas-cutaway-only display hides that layer.
Reference curves appear on composition, species density, collection, and separation plots.
Separate pumping and stage estimates remain separate calculations.

## Checks

The following commands passed. The two unit-test commands passed 176 tests in total.

```sh
npm exec tsx -- --test tests/fuel-centrifuge-ui-v44.test.ts tests/fuel-playground-integration-v47.test.ts tests/experiment-sharing.test.ts tests/fuel-learning.test.ts tests/fuel-motion-v46.test.ts tests/guide-views.test.ts
npm exec tsx -- --test tests/fuel-field-sampling.test.ts tests/fuel-scene-tools-v47.test.ts tests/fuel-comparison-ui-v47.test.ts tests/fuel-history.test.ts tests/guide-learning.test.ts tests/understanding-guide.test.ts tests/playground-guide.test.ts
npm run typecheck
npm run typecheck:infrastructure
npm run typecheck:tests
npm run typecheck:boundaries
npm run lint
npm run build
npm run check:site
npm exec playwright -- test e2e/centrifuge-reading-controls.spec.ts --project=desktop --project=phone
```

Both browser cases passed. Desktop and phone captures show the reference checkbox and the live run.
The browser checks cover overlay removal, physical time, plot scales, contextual learning tools, and link dismissal.
The source review found no new security or saved-data compatibility gap in these paths.

The build still reports its existing bundle-size advisory.
These checks establish display and calculation consistency. They do not establish experimental accuracy.
