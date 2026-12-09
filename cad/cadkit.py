"""Shared build123d helpers and the exporter used by every apparatus model.

Each model registers solid parts with metadata. export() then writes, under cad/out/<model>/:
  <model>.step         one labelled assembly in millimetres, for SolidWorks / Fusion / Onshape
  parts/<id>.stl       one mesh per registered part, in the part's own module frame (millimetres)
  cutaway/<id>.stl     the same part with the cutaway region removed (render only)
  web/<id>.stl         coarser tessellation for the browser GLB budget
  parts.json           part -> module, material, component, file, plus model metadata
"""
import json
import math
from pathlib import Path

from build123d import (Box, Compound, Cylinder, GeomType, Helix, Location, Plane, Pos, Rectangle, RectangleRounded,
                       RegularPolygon, Rot, chamfer, export_step, export_stl, extrude, sweep)

ROOT = Path(__file__).resolve().parent
TAU = 2 * math.pi


def ring(r_in, r_out, height):
    """Annulus about z, centred on z=0. r_in=0 gives a disc."""
    solid = Cylinder(r_out, height)
    return solid - Cylinder(r_in, height * 1.01) if r_in > 0 else solid


def half_ring(r_in, r_out, height):
    """Lower half (y<0) of an annulus."""
    return ring(r_in, r_out, height) & Pos(0, -r_out, 0) * Box(2.2 * r_out, 2 * r_out, 1.1 * height)


def hex_prism(across_corners_r, height, bore=0.0):
    solid = extrude(Plane.XY.offset(-height / 2) * RegularPolygon(across_corners_r, 6), height)
    return solid - Cylinder(bore, height * 1.01) if bore > 0 else solid


def soften(solid, size):
    """Break the circular edges, as machined parts are. Leaves the part as-is if OCCT refuses."""
    try:
        return chamfer(solid.edges().filter_by(GeomType.CIRCLE), size)
    except Exception:
        return solid


def helical_winding(r_in, r_out, axial, pitch, turns, corner=0):
    """Rectangular conductor (corner-rounded if corner > 0) swept along a true helix, centred on z=0."""
    height = pitch * turns
    path = Helix(pitch, height, (r_in + r_out) / 2)
    w = r_out - r_in
    shape = RectangleRounded(w, axial, min(corner, .45 * w, .45 * axial)) if corner else Rectangle(w, axial)
    profile = Plane(origin=path @ 0, x_dir=(1, 0, 0), z_dir=path % 0) * shape
    return Pos(0, 0, -height / 2) * sweep(profile, path=path, is_frenet=True)


def along(direction_deg_xy, solid):
    """Turn a part built along +z so it points radially outward at this angle in the xy plane."""
    return Rot(0, 0, direction_deg_xy) * Rot(0, 90, 0) * solid


def bolted_ring(r_in, r_out, t, circle, count, hole_r):
    flange = soften(ring(r_in, r_out, t), min(1.5, t * .1))
    for i in range(count):
        a = TAU * i / count
        flange -= Pos(circle * math.cos(a), circle * math.sin(a), 0) * Cylinder(hole_r, t * 2)
    return flange


def bolt_heads(circle, count, head_r, z):
    return [Pos(circle * math.cos(TAU * (i + .5) / count), circle * math.sin(TAU * (i + .5) / count), z) * hex_prism(head_r, head_r * .8)
            for i in range(count)]


def turbopump(r, length, fins=9):
    """Turbomolecular pump body along +z from z=0: inlet flange, finned motor housing, end cap."""
    body = Pos(0, 0, length / 2) * soften(Cylinder(r, length), r * .06)
    for i in range(fins):
        body += Pos(0, 0, length * (.45 + .45 * i / fins)) * ring(r, r * 1.12, length * .025)
    return body + Pos(0, 0, length + r * .08) * soften(Cylinder(r * .6, r * .16), r * .04)


def cable(points, r):
    from build123d import Circle, Spline
    path = Spline(*points)
    return sweep(Plane(origin=path @ 0, z_dir=path % 0) * Circle(r), path=path)


class Model:
    def __init__(self, name, basis):
        self.name, self.basis, self.parts, self.modules = name, basis, [], []

    def module(self, name, anchor_mm, **extras):
        """A rigid group placed at (0, 0, anchor_mm) in the model frame."""
        self.modules.append({'index': len(self.modules), 'name': name, 'anchorMM': anchor_mm, **extras})
        return len(self.modules) - 1

    def add(self, module, name, solid, material, component, illustrative=True, cut=True, web=True, render=True, web_tessellation=None):
        """cut=False keeps the part whole in the cutaway; web=False leaves it out of the browser GLB
        (render-only detail such as pumps and cabling); render=False leaves it out of hero renders."""
        self.parts.append({'module': module, 'name': name, 'solid': solid, 'material': material,
                           'component': component, 'illustrative': illustrative, 'cut': cut, 'web': web, 'render': render, 'webTessellation': web_tessellation})

    def export(self, cut=None, tolerance=0.05, angular=0.2, web=(0.3, 0.45), cut_planes=()):
        """cut: optional solid in model-frame mm to remove for the cutaway meshes.
        cut_planes: [(axis, mm), ...] the cut's faces, so renders can paint section faces."""
        out = ROOT / 'out' / self.name
        for sub in ('parts', 'cutaway', 'web'):
            (out / sub).mkdir(parents=True, exist_ok=True)
            for old in (out / sub).glob('*.stl'):
                old.unlink()
        children, records = [], []
        for i, part in enumerate(self.parts):
            anchor = self.modules[part['module']]['anchorMM']
            mesh_web = part['webTessellation'] or web
            local = part['solid']
            ident = f"{i:03d}"
            placed = Pos(0, 0, anchor) * local
            placed.label = f"{self.modules[part['module']]['name']} / {part['name']}"
            children.append(placed)
            export_stl(local, str(out / 'parts' / f'{ident}.stl'), tolerance=tolerance, angular_tolerance=angular)
            export_stl(local, str(out / 'web' / f'{ident}.stl'), tolerance=mesh_web[0], angular_tolerance=mesh_web[1])
            bounds = lambda s: [[round(v, 3) for v in (s.bounding_box().min.X, s.bounding_box().min.Y, s.bounding_box().min.Z)],
                                [round(v, 3) for v in (s.bounding_box().max.X, s.bounding_box().max.Y, s.bounding_box().max.Z)]]
            record = {'id': ident, 'module': part['module'], 'name': part['name'], 'material': part['material'],
                      'component': part['component'], 'illustrative': part['illustrative'], 'web': part['web'],
                      'file': f'parts/{ident}.stl', 'webFile': f'web/{ident}.stl',
                      'volumeMM3': round(local.volume, 3), 'boundsMM': bounds(local),
                      # None means the cut removes the whole part.
                      'cutawayFile': None, 'cutawayWebFile': None, 'cutawayVolumeMM3': None, 'cutawayBoundsMM': None}
            if not part['render']:
                pass                                         # viewer-only: no cutaway mesh
            elif cut is not None and not part['cut']:
                record.update(cutawayFile=record['file'], cutawayWebFile=record['webFile'],
                              cutawayVolumeMM3=record['volumeMM3'], cutawayBoundsMM=record['boundsMM'])
            elif cut is not None:
                trimmed = local - Pos(0, 0, -anchor) * cut
                if abs(trimmed.volume - local.volume) < 1e-6 * max(local.volume, 1):
                    record.update(cutawayFile=record['file'], cutawayWebFile=record['webFile'],
                                  cutawayVolumeMM3=record['volumeMM3'], cutawayBoundsMM=record['boundsMM'])
                elif trimmed.volume > 1e-3:
                    export_stl(trimmed, str(out / 'cutaway' / f'{ident}.stl'), tolerance=tolerance, angular_tolerance=angular)
                    export_stl(trimmed, str(out / 'cutaway' / f'{ident}.web.stl'), tolerance=mesh_web[0], angular_tolerance=mesh_web[1])
                    record.update(cutawayFile=f'cutaway/{ident}.stl', cutawayWebFile=f'cutaway/{ident}.web.stl',
                                  cutawayVolumeMM3=round(trimmed.volume, 3), cutawayBoundsMM=bounds(trimmed))
            records.append(record)
        export_step(Compound(children=children, label=self.name), str(out / f'{self.name}.step'))
        (out / 'parts.json').write_text(json.dumps({
            'schemaVersion': 1, 'model': self.name, 'units': 'mm', 'frame': 'model z is the machine axis',
            'basis': self.basis, 'cutPlanes': [list(c) for c in cut_planes], 'step': f'{self.name}.step', 'modules': self.modules, 'parts': records}, indent=1) + '\n')
        return out
