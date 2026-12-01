# Apparatus render finish

The supplied reference shows metal hardware against black, with narrow white edge highlights and warm side reflections.
The earlier scene used a lit environment, a large floor and broad fill lights.
That reduced shadow depth and made the metal look flat.

The shared apparatus recipe now uses a black environment and three strip lights.
Fine procedural roughness and shallow surface bump break up uniform metal reflections.
AgX tone mapping retains bright highlights. The existing apparatus dimensions and material assumptions remain illustrative.
This changes the optical presentation, not a physical calculation.

Each apparatus has an overview and a separate perspective detail shot.
The overview camera remains fixed so component markers retain their reference view.
The detail shot uses a 65 mm lens and moderate depth of field.
The recipe writes PNG and quality-92 WebP images.
The WebP file is the app image; PNG remains available for close inspection.

Partial runs previously replaced the full render manifest.
They could remove unrendered entries and replace reviewed captions with recipe text.
The manifest merge now preserves unrendered assets, reviewed titles, captions and component labels.
Only image paths and projected marker positions update.
Regression tests cover existing metadata and new assets.

Use the installed native Blender. Docker is unnecessary for this pipeline.
Render cases in sequence, with two CPU threads and persistent render data disabled.
Unused geometry and materials are removed between cases.
Rendering still needs transient memory for Cycles and denoising.

Example:

```sh
RENDER_MODES=beam-target,blanket,centrifuge \
RENDER_WIDTH=1600 RENDER_SAMPLES=96 \
RENDER_OUTPUT="$PWD/output/hero-look-final" \
RENDER_EDITABLE="$PWD/output/hero-look-final/editable" \
/Applications/Blender.app/Contents/MacOS/Blender -b -t 2 \
  --python-exit-code 1 --python blender/build_playgrounds.py
```

Keep draft output outside `web-assets` until the rendered images have been inspected.

The interactive viewer uses the same visual direction through a small reflection environment.
Three shared-geometry reflection cards replace the broad room environment.
They use no external HDR texture. Their geometry and materials are released after environment generation.
A low fill light keeps parts visible while stronger edge light separates the metal from black.
Selection, numerical overlays and hardware geometry retain their existing execution paths.

The live beam-reactor and power-reference views were inspected in the local browser.
Neither view produced a console error during that check.
All 36 targeted viewer tests and five Blender tests passed.

Six 1600 × 900 Cycles shots completed at 96 samples with two CPU threads.
The beam target, blanket and centrifuge each have an overview and a detail shot.
All six PNG images were opened for visual inspection.
Three overview PNG files and six WebP files were installed locally.
Their nine release-file hashes match the inspected exports.
Original images and the original manifest remain in `output/hero-render-before`.
Editable scenes remain in `output/hero-look-final/editable`.

`npm run typecheck`, `npm run build` and `git diff --check` passed.
The build retained its existing large-chunk warning.
The temporary preview server and this render process have stopped.

Exact checks:

```sh
node_modules/.bin/tsx --test tests/apparatus*.test.ts tests/render*.test.ts
python3 -m unittest discover -s blender -p 'test_*.py'
npm run typecheck
npm run build
git diff --check
```
