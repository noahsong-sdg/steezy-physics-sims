# 3D Rendering Style Guidelines

Use this guide for interactive engineering models in Mass Spinner.
The target is dark metal, strong lighting contrast, and clear mechanical detail.
The model must remain useful for learning.

## Visual references

The user supplied this reference. Its original author is not recorded here.

![User reference: dark metal, bright edges, warm reflections](rendering/user-reference.png)

The user approved the style of this deployed Antares render on 2026-11-29.
This image records the baseline at source revision `c7a2e421de292689d2fb5dc75ab045c64836011a`.

![Approved Antares dark-metal baseline](rendering/approved-dark-metal.png)

## Main rules

1. Use dark metal for large housings.
2. Use brighter metal for machined edges, flanges, and ribs.
3. Use narrow reflections to show curved surfaces.
4. Keep cavities darker than exposed edges.
5. Use small warm reflections with cool white edge light.
6. Add mechanical detail at real component boundaries.
7. Keep the selected component and its function clear.
8. Keep direct rotation, zoom, selection, and cutaway controls.

Do not reduce the brightness of the complete scene to make the metal darker.
That change also hides internal parts and teaching colors.
Change the housing finish first. Then adjust the light sources.

## Materials

Use physically based rendering (PBR).
PBR calculates surface light response from material properties and scene lighting.
Metalness sets the metallic response. Roughness spreads reflected light.
A bump map changes the apparent surface normal without changing the mesh outline.

The following values record the approved Three.js baseline.
They are visual settings, not measured Antares material properties.

| Surface | Base color | Metalness | Roughness |
| --- | --- | ---: | ---: |
| Dark metal housing | `#555d64` | 1 | 0.38 |
| Machined metal edge | `#aab0b5` | 1 | 0.28 |
| Muted copper or bronze detail | `#7c644c` | 1 | 0.28 |
| Warm metal detail | `#9a8868` | 1 | 0.28 |
| Dark structural part | `#363b42` | 0.55 | 0.48 |
| Graphite | `#343638` | 0.05 | 0.78 |

The metal surfaces share a deterministic 128 × 128 roughness and bump texture.
Its repeat is `(1, 4)`. Its bump scale is `0.00025` in the illustrative scene coordinates.
The roughness texture modifies the listed roughness values.
Keep surface variation small. Avoid visible repeated stripes, deep scratches, and plastic-like surfaces.

Do not apply the metal palette to every material.
Keep graphite, fuel coatings, fluids, and atomic species distinct.
Use color to explain a material or process. Do not use color as the only explanation.

## Lighting and output

A softbox is a light panel that produces a broad or narrow reflection.
Use narrow studio panels for the main metal reflections.
Use weak fill light to keep recessed parts visible.
Keep warm fill weaker than the main cool reflection.

The approved environment uses these panels. Each panel faces the scene origin.
The dimensions and positions use illustrative scene coordinates.
Intensity values are renderer settings, not calibrated light measurements.

| Panel | Color | Intensity | Width × height | Position |
| --- | --- | ---: | --- | --- |
| Main strip | `#f4f6ff` | 8 | 0.55 × 8 | `(-4, 4, -3)` |
| Secondary strip | `#ffffff` | 3.4 | 0.8 × 7 | `(4, 5, 2)` |
| Warm strip | `#e4c9a0` | 0.9 | 1.4 × 5 | `(1, -3, -4)` |
| Weak fill panel | `#dce3ed` | 0.18 | 3 × 4 | `(7, 5, -8)` |

The environment intensity is `0.85`. The environment prefilter sigma is `0.06`.
The hemisphere light intensity is `0.12`.
The cool rim light intensity is `2.5`. The warm light intensity is `0.3`.
The white key light intensity is `0.65`.

Use a near-black background: `#08090b`.
The baseline uses sRGB output and ACES filmic tone mapping.
Tone mapping converts scene light values to display values.
The renderer uses antialiasing and a device pixel ratio limit of 2.

These settings form one lighting arrangement. Do not copy isolated intensity values into a different arrangement without visual checks.
Do not add decorative glow or lens effects that hide boundaries.

## Mechanical detail

Use wall thickness, open bores, flanges, washers, recessed fasteners, seams, and small edge bevels.
A bevel is a narrow surface between two faces. It makes an edge catch light.
Keep curved surfaces smooth. Keep flat end faces flat.
Use geometric recesses where close inspection must show real depth.

Connect each detail to its parent component.
Keep component selection valid in closed, cutaway, and separated views.
Do not add hardware that suggests a verified construction detail without a source.
State when geometry, dimensions, joints, or finishes are illustrative.
Separate visible physical detail from the physics that the model actually calculates.

## Views for learning

Use the closed view to teach the outside form and component locations.
Use the cutaway view to teach internal boundaries and paths.
Use the separated view to teach component relationships.
Use a process diagram when the 3D arrangement cannot clearly show fluid, heat, work, or electrical connections.

Keep labels outside important geometry where space permits.
Attach each label line to the named surface.
Provide text and keyboard controls for important selections.
Keep camera reset explicit. Do not reset the learner's camera during ordinary component selection.

Use motion to explain a process or state change.
Do not imply measured speed, power, or particle count through decorative animation.
Show units and a scale statement when a view represents measured data.

## Review procedure

1. Capture the closed, cutaway, and separated assembly views.
2. Capture one close view of a mechanical joint.
3. Capture the fuel-layer and atomic views after lighting changes.
4. Repeat the captures at desktop and narrow-screen sizes.
5. Compare the captures with both reference images above.
6. Check important parts at more than one camera angle.
7. Check rotation, zoom, selection, labels, and keyboard controls.
8. Check idle rendering and recovery after WebGL context loss.

Accept the change only when dark surfaces remain distinguishable and bright edges keep detail.
Check that fuel layers and atomic species remain distinct.
Check that labels do not hide the selected part.
Check the numeric output separately from the image.
A realistic image does not establish physical accuracy.

The approved Antares assembly has 157 meshes and 47,208 triangles.
Its current regression limits are 160 meshes and 50,000 triangles.
These are Antares limits, not universal limits for all project objects.
Keep added detail within the relevant object's tested performance budget.

## Implementation references

- [Materials, geometry, camera, and lighting](../../src/antares-scene.ts)
- [Geometry and selection checks](../../tests/antares-scene.test.ts)
- [Interactive rendering checks](../../e2e/antares-rendering.spec.ts)

The source paths above are relative to this document's directory.
Use the approved image as the visual baseline. Use current source and tests for the active implementation.
