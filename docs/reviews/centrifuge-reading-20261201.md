# Centrifuge reading and sharing checks

## Changes and causes

Copy link exposed the link and status but provided no close action.
Close link and Escape now hide both items and return focus to Copy link.
Closing also changes the share revision. A delayed clipboard result cannot restore the status.
This uses the existing revision check instead of a second popup state.

Two coupled display choices used the same calculated run. The flow view showed a separate throughput reference.
The visible menu now offers Coupled run and Equilibrium reference.
Old identifiers remain available for tutorial actions and saved links. Old flow links open equilibrium and retain their run inputs and drive history.
The pumping calculation remains available under Plots.

Shared vertical scales compressed the light-species and ion curves.
A labelled right axis now enlarges these curves without changing their physical values.
Purity and its equilibrium reference share the right axis in Separation over time.
Inner light purity uses the right axis in Purity & recovery.
Light-species energy, light partial pressure, and ion angular momentum also use the right axis.
Clear Separate vertical scales to restore one scale.
Species density already divides each species by its own mean; it retains a shared scale.
Axis assignment depends on the quantity, not abundance. Pinned cases therefore use consistent scales.
Readouts, uncertainty bands, selected markers, and chronological endpoints use the correct axis.
Equal displayed heights on separate axes do not imply equal physical values.

The learning tools previously appeared below every plot.
Comparisons now follow composition, density, or collection topics. Unrelated comparisons do not keep a visible result.
The independent equilibrium calculator appears with Composition. Tutorial links select that plot before opening the calculator.
The general plot comparison notes now appear once under View.
These changes keep the existing tools without repeating unrelated controls.

## Verification commands

```sh
npm exec tsx -- --test tests/experiment-sharing.test.ts tests/fuel-learning-ui.test.ts tests/fuel-centrifuge-ui-v44.test.ts tests/fuel-playground-integration-v47.test.ts tests/responsive-plots-v38.test.ts tests/guide-views.test.ts tests/playground-guide.test.ts tests/large-history-plots-v61.test.ts tests/plot-cleanup.test.ts tests/equation-plots.test.ts tests/fuel-equilibrium-ui.test.ts
npm run typecheck
npm run typecheck:infrastructure
npm run typecheck:tests
npm run typecheck:boundaries
npm run lint
npm run build
npm run check:site
npm exec playwright -- test e2e/centrifuge-reading-controls.spec.ts
```

The focused test set passes all 156 tests.
Tests include an old flow link, a delayed clipboard result, an absent species, dense histories, and a change between axis settings.
The build retains its existing large-chunk warning.
These are interface and numerical display checks. They do not add physical validation or change the solver equations.
