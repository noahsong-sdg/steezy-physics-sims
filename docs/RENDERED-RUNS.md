# Calculated runs and animation

The Target panel can play the completed calculation. Select **Play run**, **Rewind**, or a playback speed.
Each frame uses the latest calculated sample at that physical time. Playback does not calculate a new solution.
A manual time change stops playback. A source change cancels playback and disables export until the new calculation completes.
Playback also stops when the page or reactor view becomes inactive.

Select **Export animation data** to save 48 frames from the completed run.
The export includes physical time, source rates, cell temperatures, heat flux, energy balances, inputs, and producing-code identity.
The display clock compresses the physical run into four seconds at 12 frames per second.
Particle travel uses a separate slow display clock. The particles are weighted source markers.
Their number is limited to 96 incident ions and 64 neutrons.

## Render with Blender

Use a beam-target scene from `blender/build_playgrounds.py`. Use the exported animation JSON as the input.
Supply a new output directory:

```sh
/Applications/Blender.app/Contents/MacOS/Blender \
  -b output/hero-look-final/editable/beam-target.blend \
  --python blender/render_run.py -- \
  /absolute/path/mass-spinner-rendered-run.json output/new-run-frames

ffmpeg -framerate 12 -i output/new-run-frames/frame%04d.png \
  -c:v libx264 -pix_fmt yuv420p -movflags +faststart output/new-run.mp4
```

The renderer uses the existing scene materials and lights. It uses two CPU threads and releases render data between frames.
The preview uses 640 × 360 pixels and eight samples per pixel.
All particle instances share two small meshes. No Docker process or external solver runs during rendering.

For an existing full Target export, convert the completed run first:

```sh
node_modules/.bin/tsx scripts/export-rendered-run.ts \
  /absolute/path/mass-spinner-coupled-target.json output/new-run.json
```

The conversion script also accepts a retained beam/target input. In that case it calculates a new app scenario.
This scenario uses 64 backing cells and 160 output samples. The file records its input and code hashes.

## Physical scope

The animation shows the app model result. It does not provide a new physical validation.
The hardware coordinates and visible film thickness are illustrative.
The target colour uses a fixed 293.15–350 K scale. It does not represent thermal light emission.
The readout gives the calculated maximum cell temperature.
Neutron markers use the existing source direction samples. They do not simulate scattering or attenuation.
The model does not calculate coolant flow. Cooling follows the configured thermal boundary condition.
Unqualified activation results are not added to this path.

The local example is `output/rendered-run/run.json`. Its input is the retained `film-thermal-source.json` scenario.
The example has 10 seconds of beam operation and five seconds of cooling.
Its radiation-heating option is off. The example must not be described as a new SALAMANDER transport calculation.

Animation exports now use `rendered-beam-run-v2`. The renderer rejects v1 because those heat fields used uniform backing widths on a graded mesh. Export the calculation again. The coupled reaction-depth markers now follow the selected calculated reaction rates.

The separate engineering reference adds coolant-channel and radial solid calculations. These recorded scenarios do not alter this animation or the accepted live source. See [Reactor engineering](REACTOR-ENGINEERING.md).
