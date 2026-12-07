"""Engineering views from the CAD solids: hidden-line orthographic projections, exported as SVG.

  cad/.venv/bin/python cad/drawings.py [centrifuge] [beam-target]

Reads the solids back from cad/out/<model>/<model>.step (what a CAD user would open) and writes
cad/out/<model>/drawings/: a side elevation of the full part, a side section (cutting plane through the
axis) and an end view. Visible edges are solid, hidden edges dashed. Dimensions in the title note are the
accepted ones only; everything else is illustrative, as parts.json records.
"""
import json
import sys
from pathlib import Path

from build123d import Box, Compound, ExportSVG, LineType, Pos, Unit, import_step

ROOT = Path(__file__).resolve().parent
VIEWS = {
    # name: (camera origin direction, up), model z is the machine axis
    'side': ((0, 0, 0), (1, 0, 0), (0, 1, 0)),
    'end': ((0, 0, 0), (0, 0, 1), (0, 1, 0)),
}


def project(shape, direction, up, path, note):
    bb = shape.bounding_box()
    centre = bb.center()
    far = 10 * max(bb.size.X, bb.size.Y, bb.size.Z)
    origin = (centre.X + direction[0] * far, centre.Y + direction[1] * far, centre.Z + direction[2] * far)
    visible, hidden = shape.project_to_viewport(origin, up, (centre.X, centre.Y, centre.Z))
    svg = ExportSVG(unit=Unit.MM, line_weight=.18, margin=10)
    svg.add_layer('visible', line_weight=.25)
    svg.add_layer('hidden', line_color=(120, 120, 120), line_type=LineType.ISO_DASH, line_weight=.12)
    svg.add_shape(hidden, layer='hidden')
    svg.add_shape(visible, layer='visible')
    svg.write(str(path))
    text = path.read_text().replace('</svg>', f'<!-- {note} --></svg>')
    path.write_text(text)


for model in sys.argv[1:] or ['centrifuge', 'beam-target']:
    out = ROOT / 'out' / model
    spec = json.loads((out / 'parts.json').read_text())
    solids = import_step(str(out / f'{model}.step')).solids()
    whole = Compound(children=list(solids))
    bb = whole.bounding_box()
    # Section: drop everything on the +x side of the axis plane, look at the cut face.
    keep = Pos(bb.min.X / 2 - .5, bb.center().Y, bb.center().Z) * Box(abs(bb.min.X) + 1, bb.size.Y + 2, bb.size.Z + 2)
    section = Compound(children=[s & keep for s in solids if s.bounding_box().min.X < 0])
    drawings = out / 'drawings'
    drawings.mkdir(exist_ok=True)
    note = spec['basis']
    _, direction, up = VIEWS['side']
    project(whole, direction, up, drawings / 'side-elevation.svg', note)
    project(section, direction, up, drawings / 'side-section.svg', 'Section on the axis plane. ' + note)
    _, direction, up = VIEWS['end']
    project(whole, direction, up, drawings / 'end-view.svg', note)
    print(f'{model}: drawings -> {drawings}')
