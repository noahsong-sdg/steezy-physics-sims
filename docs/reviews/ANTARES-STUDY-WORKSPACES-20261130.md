# Antares study workspaces

## Purpose

Give each subject one page with its model, calculation, and explanation together. Keep the supplied note below the title. The geometry is illustrative. It is not an Antares design.

## Changes and causes

### Subject navigation

The former page combined eleven lesson steps, three scales, and progress controls. Each control changed a different part of the page. A reader had to choose between several routes before studying the machine.

The overview now has three model cards: reactor, materials, and accelerator. Each card opens a subject page. The desktop pages use model, calculation, and explanation columns in a 1:1:2 ratio. Narrow screens stack these columns. The step counter, Back and Continue controls, aggregate progress strip, return links, and heading labels were removed.

One shared HTML template supplies the three pages. The build copies this template to each public route. The entry module chooses the required controller. This keeps the route change small and avoids three copies of the lesson content. Old subject anchors select the corresponding page.

### Equations and model selection

The old graphs showed responses without the governing equation beside them. A reader could change an input without knowing the assumptions behind the result.

Each reactor graph now has its equation, term definitions, assumptions, and current substitution. The calculation uses the existing response function. This avoids disagreement between the graph and its explanation. The conversion lesson identifies the Carnot expression as a reversible upper bound, not actual Brayton efficiency.

Compressor, heater, turbine, and cooler words use matching model colors. Pointer, keyboard focus, and click select the corresponding highlight. The component selector remains available when the model cannot render.

### Cross-panel material evidence

The old transport controller searched its own section for controls and plots. Moving a plot to the center column made that search fail. The evidence action also searched the former section. In simple terms, both controls looked in the old place.

The transport controller now retains the original node references before layout changes. The evidence action finds its unique target across the page. The plots remain the original data-driven SVG nodes. The current-record figure is hidden during loading or a failed download. This preserves the existing stale-result boundary. Failed physical qualification screens remain visible with their warnings.

These changes preserve the scientific functions and recorded results. They avoid a duplicate plotting controller or a second copy of the data state.

### Accelerator model and lighting

The accelerator previously had a schematic but no orbitable hardware model. It now has generic electric-field, vacuum, and magnetic regions. Flanges, bolts, supports, and a pump make the regions distinct. Picking and concept buttons share the same selection state.

The model uses dark metal and the reactor's narrow studio-light environment. The tested camera-fit function keeps the long model inside the viewport. Rendering stops when the scene is idle. A restored WebGL context rebuilds the environment and draws again.

The beam axis is illustrative. It is not a simulated trajectory. The equations use normalized teaching quantities. No company dimensions or operating specifications are implied.

## Evidence and limits

Regression tests cover separate routes, old anchors, panel placement, linked colors, equation values, and cross-panel material updates. Browser tests inspect actual rendered pixels and WebGL recovery. Existing failed-screen, record-identity, and engineering-constraint checks remain in place.

The release record contains the exact final checks and deployment result. Interface tests establish behavior. They do not qualify an engineering design or validate the underlying material pilot.

## Local verification

- `npm test`: 1,903 passed.
- `npm run typecheck`: passed, including contract checks.
- `npm run typecheck:infrastructure`: passed.
- `npm run typecheck:boundaries`: passed.
- `npm run typecheck:tests`: passed.
- `npm run lint`: passed.
- `npm run build`: passed. The existing large-chunk notice remains.
- `npm run check:site`: passed.
- `npm run check:assets`: passed.
- `npm run check:gltf`: passed.
- Eight affected browser files: 100 passed initially. Six cases failed on the two layouts.
- After the cross-panel fix and route assertions changed, all six affected cases passed.
- Desktop screenshots and two phone views were inspected. No horizontal overflow was observed in the tested views.

The initial failures were the moved evidence target, the former section order, and an obsolete documentation URL assertion. Their replacements retain the scientific checks. CI must qualify the exact committed artifact before deployment.

## CI follow-up: axis-label margin

Linux font metrics exposed a clipped energy-axis label after its font size increased. Its left edge extended slightly outside the SVG view box. The local font metrics did not expose this case.

The two center-column transport plots now reserve 12 additional SVG units on the left. The data coordinates, reservoir widths, and font size stay unchanged. This adds the missing space without shrinking the labels or changing a scientific calculation. The browser regression now requires at least four rendered pixels of left margin. A unit test also checks the enlarged view box.
