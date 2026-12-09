"""Engineering views from the CAD solids: hidden-line orthographic projections, exported as SVG.

  cad/.venv/bin/python cad/drawings.py [centrifuge] [beam-target]

Reads the solids back from cad/out/<model>/<model>.step (what a CAD user would open) and writes
cad/out/<model>/drawings/: a side elevation of the full part, a side section (cutting plane through the
axis) and an end view. Visible edges are solid, hidden edges dashed. Each sheet carries overall dimensions
and a title block (scale 1:1 in mm); geometry other than the accepted parameters is illustrative.
"""
import json
import re
import sys
from datetime import date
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
    annotate(path, note)


def annotate(path, note, margin=10):
    """Overall dimensions (drawn 1:1, so the extent is the size) plus a title block below the view."""
    text = path.read_text()
    x, y, w, h = map(float, re.search(r'viewBox="([^"]+)"', text).group(1).split())
    x0, x1, y0, y1 = x + margin, x + w - margin, y + margin, y + h - margin
    dw, dh = x1 - x0, y1 - y0
    extra_b, extra_r, fs = 62, 30, 4.2
    W, H = w + extra_r, h + extra_b
    model, view = path.parent.parent.name, path.stem.replace('-', ' ')
    g = ['<g font-family="Helvetica, Arial, sans-serif" fill="none" stroke="black" stroke-width="0.18">',
         '<defs><marker id="a" viewBox="0 0 10 10" refX="10" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">'
         '<path d="M0,2 L10,5 L0,8 z" fill="black" stroke="none"/></marker></defs>']
    yd = y1 + 12   # horizontal overall dimension
    g += [f'<line x1="{x0}" y1="{y1 + 2}" x2="{x0}" y2="{yd + 2}"/>', f'<line x1="{x1}" y1="{y1 + 2}" x2="{x1}" y2="{yd + 2}"/>',
          f'<line x1="{x0}" y1="{yd}" x2="{x1}" y2="{yd}" marker-start="url(#a)" marker-end="url(#a)"/>',
          f'<text x="{(x0 + x1) / 2}" y="{yd - 1.5}" font-size="{fs}" text-anchor="middle" fill="black" stroke="none">{dw:.0f}</text>']
    xd = x1 + 14   # vertical overall dimension
    g += [f'<line x1="{x1 + 2}" y1="{y0}" x2="{xd + 2}" y2="{y0}"/>', f'<line x1="{x1 + 2}" y1="{y1}" x2="{xd + 2}" y2="{y1}"/>',
          f'<line x1="{xd}" y1="{y0}" x2="{xd}" y2="{y1}" marker-start="url(#a)" marker-end="url(#a)"/>',
          f'<text x="{xd + 1.5}" y="{(y0 + y1) / 2}" font-size="{fs}" fill="black" stroke="none" '
          f'transform="rotate(-90 {xd + 1.5} {(y0 + y1) / 2})" text-anchor="middle" dy="3.5">{dh:.0f}</text>']
    bw, bh = min(180, W - 20), 30   # title block, bottom right
    bx, by = x + W - 10 - bw, y + H - 10 - bh
    rows = [(f'{model.upper()} - {view.upper()}', 6), ('Scale 1:1 (drawn in mm) | Units: mm | Third-angle projection', 3.4),
            ('Overall sizes only. Geometry is illustrative except the accepted parameters.', 3.0),
            (f'Source: {model}.step | {date.today().isoformat()}', 3.0)]
    g.append(f'<rect x="{bx}" y="{by}" width="{bw}" height="{bh}" stroke-width="0.35"/>')
    g.append(f'<line x1="{bx}" y1="{by + 10}" x2="{bx + bw}" y2="{by + 10}"/>')
    ty = by + 7.5
    for i, (t, size) in enumerate(rows):
        g.append(f'<text x="{bx + 3}" y="{ty}" font-size="{size}" fill="black" stroke="none">{t}</text>')
        ty += 9 if i == 0 else 6
    g.append('</g>')
    text = re.sub(r'width="[^"]+" height="[^"]+" viewBox="[^"]+"', f'width="{W}mm" height="{H}mm" viewBox="{x} {y} {W} {H}"', text, 1)
    note = note.replace('--', '-')
    text = text.replace('</svg>', f'<rect x="{x}" y="{y}" width="{W}" height="{H}" fill="white" stroke="none" style="display:none"/>'
                        + '\n'.join(g) + f'<!-- {note} --></svg>')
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
