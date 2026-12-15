# Apparatus CAD

One parametric model per machine is the source of truth for the STEP file, the engineering drawings, the
hero renders and the browser GLB. Change a parameter, rebuild, and all four follow.

```
cad/params/<model>.json  ->  cad/<model>_b123d.py  ->  cad/out/<model>/
                                                         <model>.step        open in SolidWorks / Fusion / Onshape
                                                         parts.json          part -> module, material, component, files
                                                         parts/  web/  cutaway/   meshes (mm)
                                                         drawings/*.svg      hidden-line elevation, section, end view
                     cad/out/<model>/ -> render/hero.py + render/post.py -> render/publish.py -> web-assets/renders/
                     cad/out/<model>/ -> blender/build_fuel_assembly.py, blender/build_beam_target_glb.py -> GLB
```

| Model | Script | Accepted dimensions | Everything else |
|---|---|---|---|
| Centrifuge | `centrifuge_b123d.py` | vessel radius 0.12 m and length 0.8 m (`DEFAULT_FUEL_CENTRIFUGE`) | illustrative |
| Beam target | `beam_target_b123d.py` | none: Marathon publishes no hardware dimensions | illustrative, viewer scale |

`parts.json` marks each part `illustrative` so nobody mistakes the STEP for a fabrication drawing.

## Rebuild

```sh
uv venv --python 3.11 cad/.venv && uv pip sync -p cad/.venv --require-hashes cad/requirements.lock   # once
cad/.venv/bin/python cad/centrifuge_b123d.py
cad/.venv/bin/python cad/beam_target_b123d.py
cad/.venv/bin/python cad/drawings.py                     # slow: hidden-line removal over every solid

# Hero stills (Cycles). --preview renders at half size with 48 samples.
blender -b -P render/hero.py -- --model centrifuge  --shot hero
blender -b -P render/hero.py -- --model centrifuge  --shot detail
blender -b -P render/hero.py -- --model beam-target --shot hero
blender -b -P render/hero.py -- --model beam-target --shot detail
python render/publish.py centrifuge beam-target         # needs numpy + Pillow

# Browser assets
/Applications/Blender.app/Contents/MacOS/Blender --background --factory-startup --python blender/build_fuel_assembly.py -- output/assembly
cp output/assembly/centrifuge-assembly.glb web-assets/models/centrifuge-assembly.glb
npm run qualify:gltf                                    # rewrites docs/assembly-qualification.json
/Applications/Blender.app/Contents/MacOS/Blender --background --factory-startup --python blender/build_beam_target_glb.py
npm run check:gltf
```

The contact and pressure-wall rebuild used local Blender 5.3.0. The output assembly manifest records the actual Blender version. Use a fresh output directory.

## The two looks

The engineering view and the beauty view come from the same solids and differ only in presentation:

- **Drawings** (`cad/drawings.py`): orthographic, hidden lines dashed, a section on the axis plane.
- **Hero renders** (`render/look.py`): a perspective long lens with shallow depth of field, one hard rim
  light on a black void, micro-varied roughness and bump, emissive physics overlays (plasma, ion orbits,
  field lines, beam, neutrons), AgX High Contrast, then bloom, vignette and grain in `render/post.py`.
  The overlays show where things are, not computed values.

The artifact lock targets Python 3.11 and retains build123d 0.13.0. Update explicitly with `uv pip compile cad/requirements.txt --python-version 3.11 --generate-hashes -o cad/requirements.lock`. This is the CAD environment, separate from the browser release.
