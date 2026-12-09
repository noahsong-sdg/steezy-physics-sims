"""Compact beam-target neutron source as parametric CAD (build123d / OCCT), driven by cad/params/beam-target.json.

  cad/.venv/bin/python cad/beam_target_b123d.py

Model frame: z along the beam, y up. Writes cad/out/beam-target/ (STEP, per-part STL, upper-half cutaway STL,
parts.json). The full solids go in the STEP; the viewer and hero renders use the cutaway.
"""
import json
import math

from build123d import Box, Cylinder, Pos, Rot

from cadkit import ROOT, TAU, Model, bolted_ring, cable, helical_winding, hex_prism, ring, soften, turbopump

P = json.loads((ROOT / 'params' / 'beam-target.json').read_text())
I = P['illustrative']
SRC, COL, DR, CH = I['source'], I['column'], I['drift'], I['chamber']

m = Model('beam-target', P['basis'])
beamline = m.module('Beamline', 0)
add = lambda name, solid, material, component, **k: m.add(beamline, name, solid, material, component, **k)
along_y = Rot(90, 0, 0)   # part axis z -> model y (vertical)
along_x = Rot(0, 90, 0)   # part axis z -> model x (horizontal, across the beam)


def bolted_flange(name, z, r_in, r_out, t, circle, count, bolt_r, component, length=None):
    flange = soften(ring(r_in, r_out, t), min(6, t * .1))
    spots = [(circle * math.cos(TAU * i / count), circle * math.sin(TAU * i / count)) for i in range(count)]
    for x, y in spots:
        flange -= Pos(x, y, 0) * Cylinder(bolt_r * 1.1, t * 2)
    add(name, Pos(0, 0, z) * flange, 'Stainless steel', component, cut=False)   # flanges stay whole: a stepped cutaway
    length = length or t * 1.6
    for x, y in spots:
        add('Flange bolt', Pos(x, y, z) * Cylinder(bolt_r, length), 'Stainless steel', component, cut=False)
        for side in (-1, 1):
            add('Flange nut', Pos(x, y, z + side * (t / 2 + bolt_r * .5)) * hex_prism(bolt_r * 1.7, bolt_r, bore=bolt_r), 'Stainless steel', component, cut=False)


def tube_y(name, x, y, z, r_out, r_in, length, material, component, **kwargs):
    add(name, Pos(x, y, z) * along_y * ring(r_in, r_out, length), material, component, **kwargs)


# 1  RF ion source
sz = SRC['z']
ri, ro, ln = SRC['chamber']
add('Source chamber', Pos(0, 0, sz) * ring(ri, ro, ln), 'Stainless steel', 'rf-source')
ri, ro, ln = SRC['rfTube']
add('Ceramic RF discharge tube', Pos(0, 0, sz) * ring(ri, ro, ln), 'Alumina', 'rf-source')
A = SRC['antenna']
add('RF antenna winding', Pos(0, 0, sz) * helical_winding(A['r'][0], A['r'][1], A['axial'], A['pitch'], A['turns']), 'Copper', 'rf-source')
add('Source back plate', Pos(0, 0, sz - 520) * soften(ring(0, 500, 50), 4), 'Stainless steel', 'rf-source')
bolted_flange('Source flange', sz + 530, 200, 580, 70, 535, 16, 22, 'rf-source')
tube_y('Deuterium gas feed', 0, -750, sz - 250, 50, 38, 500, 'Stainless steel', 'rf-source')
add('RF feedthrough', Pos(-620, -250, sz + 150) * along_x * soften(ring(20, 55, 340), 3), 'Alumina', 'rf-source')

# 2  Graded acceleration column: steel grading rings and electrodes, corrugated ceramic between them
z0, z1, n = COL['z0'], COL['z1'], COL['gaps']
gri, gro, gt = COL['gradingRing']
for i in range(n + 1):
    z = z0 + (z1 - z0) * i / n
    add('Grading ring', Pos(0, 0, z) * soften(ring(gri, gro, gt), 6), 'Stainless steel', 'accelerator')
    add('Acceleration electrode', Pos(0, 0, z) * soften(ring(COL['electrodeAperture'], 340, 25), 4), 'Stainless steel', 'accelerator')
    if i < n:
        for k in range(3):
            add('Corrugated ceramic insulator', Pos(0, 0, z + (z1 - z0) / n * (.25 + .25 * k)) * soften(ring(380, 460 if k != 1 else 430, 55), 5), 'Alumina', 'accelerator')
bolted_flange('Column exit flange', z1 + 60, 170, 580, 70, 535, 16, 22, 'accelerator')

# 3  Drift tube with two focusing solenoids
d0, d1 = DR['z0'], DR['z1']
add('Drift tube', Pos(0, 0, (d0 + d1) / 2) * ring(DR['tube'][0], DR['tube'][1], d1 - d0), 'Stainless steel', 'beamline')
S = DR['solenoid']
for z in DR['solenoids']:
    add('Focusing solenoid former', Pos(0, 0, z) * soften(ring(210, 310, 300), 6), 'Structural steel', 'beamline')
    add('Focusing solenoid winding', Pos(0, 0, z) * helical_winding(S['r'][0], S['r'][1], S['axial'], S['pitch'], S['turns']), 'Copper', 'beamline')
    for side in (-1, 1):
        add('Solenoid end cheek', Pos(0, 0, z + side * 160) * soften(ring(210, 400, 20), 3), 'Structural steel', 'beamline')
bolted_flange('Drift flange', d1 - 30, 160, 340, 60, 290, 12, 18, 'beamline')

# 4  Target chamber with LiT on water-cooled copper
tz, face = CH['z'], CH['face']
backing_rear = face + CH['backing'][1]
cover_thickness = 10
coolant_start = backing_rear + cover_thickness
coolant_length = 350
coolant_end = coolant_start + coolant_length
ri, ro, ln = CH['shell']
add('Target chamber', Pos(0, 0, tz) * ring(ri, ro, ln), 'Stainless steel', 'beamline')
add('Chamber entrance plate', Pos(0, 0, d1 + 30) * soften(ring(160, 660, 60), 5), 'Stainless steel', 'beamline')
bolted_flange('Chamber back flange', tz + 580, 0, 740, 70, 690, 20, 22, 'beamline')
add('Copper target backing', Pos(0, 0, face + CH['backing'][1] / 2) * soften(ring(0, CH['backing'][0], CH['backing'][1]), 6), 'Copper', 'substrate')
add('Coolant channel cover', Pos(0, 0, backing_rear + cover_thickness / 2) * ring(0, 300, 10), 'Copper', 'substrate')
add('LiT layer - exaggerated thickness', Pos(0, 0, face - CH['lit'][1] / 2) * ring(0, CH['lit'][0], CH['lit'][1]), 'LiT', 'target')
for y in (-200, 200):
    add('Coolant line', Pos(0, y, coolant_start + coolant_length / 2) * Cylinder(40, 350), 'Coolant hardware', 'substrate', cut=False)
    add('Coolant elbow run', Pos(0, y, coolant_end + 40) * Cylinder(40, 80), 'Coolant hardware', 'substrate', cut=False)
    tube_y('Coolant riser', 0, (y - 1020) / 2, coolant_end + 80, 40, 0, abs(y + 1020), 'Coolant hardware', 'substrate', cut=False)
add('Viewport neck', Pos(-660, -150, tz - 150) * along_x * ring(100, 130, 220), 'Stainless steel', 'beamline')
add('Viewport window', Pos(-780, -150, tz - 150) * along_x * Cylinder(100, 20), 'Glass', 'beamline')
tube_y('Pump port', 0, -850, tz - 100, 160, 140, 500, 'Stainless steel', 'beamline')
tube_y('Pump flange', 0, -1000, tz - 100, 240, 140, 50, 'Stainless steel', 'beamline')

# 5  Stands
for z, top in I['stands']:
    add('Beamline stand cradle', Pos(0, top - 50, z) * Box(550, 100, 220), 'Stainless steel', 'support')
    h = top - 100 + 1020
    for x in (-198, 198):
        add('Beamline stand post', Pos(x, (top - 100 - 1020) / 2, z) * Box(120, h, 120), 'Structural steel', 'support')
    add('Beamline stand foot', Pos(0, -1050, z) * Box(750, 60, 420), 'Structural steel', 'support')

# Render-only plant detail on the -x (camera) side, left out of the browser GLB.
det = lambda name, solid, material, component: add(name, solid, material, component, web=False, cut=False)
to_minus_x = Rot(0, -90, 0)
det('Pump port tube', Pos(-295, 0, 200) * to_minus_x * ring(55, 62, 210), 'Stainless steel', 'beamline')
det('Pump port flange', Pos(-405, 0, 200) * to_minus_x * bolted_ring(55, 105, 20, 85, 8, 6), 'Stainless steel', 'beamline')
det('Turbomolecular pump', Pos(-415, 0, 200) * to_minus_x * turbopump(100, 240), 'Pump housing', 'beamline')
for z, x0 in ((sz - 250, -500), (tz + 300, -660)):
    det('Gauge port', Pos(x0 - 40, 0, z) * to_minus_x * ring(15, 20, 80), 'Stainless steel', 'beamline')
    det('Gauge flange', Pos(x0 - 80, 0, z) * to_minus_x * bolted_ring(15, 38, 10, 30, 6, 3), 'Stainless steel', 'beamline')
    det('Ionisation gauge head', Pos(x0 - 145, 0, z) * to_minus_x * soften(Cylinder(32, 120), 3), 'Pump housing', 'beamline')
det('RF matching network', Pos(-920, -250, sz + 150) * soften(Box(260, 320, 380), 6), 'Pump housing', 'rf-source')
det('High-voltage cable', cable([(-520, -60, z1 - 60), (-700, -300, z1 + 60), (-820, -800, z1 + 300), (-840, -1060, z1 + 700)], 28), 'Cable jacket', 'accelerator')
for x in (-430, -480):
    det('Cooling water line', Pos(x, -1060, (sz + tz) / 2 + 300) * Cylinder(14, tz - sz + 1300), 'Coolant hardware', 'substrate')
det('Bench rail', Pos(0, -1105, (sz + tz) / 2 + 200) * soften(Box(950, 30, tz - sz + 1800), 3), 'Bench', 'support')

# Render-only: stand hardware (gussets, cross brace, levelling feet), RF box finish, chamber ribs and ports.
for z, top in I['stands']:
    for x in (-198, 198):
        for dz in (-1, 1):
            g = Pos(x, -1020 + 60, z + dz * 95) * Rot(0, 0, 0) * Box(14, 120, 70)
            det('Stand gusset', g, 'Structural steel', 'support')
    det('Stand cross brace', Pos(0, (top - 1020) / 2 - 60, z) * soften(Box(276, 60, 40), 3), 'Structural steel', 'support')
    for x in (-310, 310):
        for dz in (-160, 160):
            det('Levelling foot', Pos(x, -1092, z + dz) * along_y * soften(Cylinder(32, 24), 3), 'Stainless steel', 'support')
            det('Levelling screw', Pos(x, -1060, z + dz) * along_y * hex_prism(16, 40), 'Stainless steel', 'support')
mx, my, mz = -920, -250, sz + 150
for k in range(9):   # vent louvres on the camera face
    det('RF box louvre', Pos(mx - 132, my - 100 + 25 * k, mz) * soften(Box(6, 8, 260), 1.5), 'Pump housing', 'rf-source')
for dy in (-120, 120):
    det('RF box handle', Pos(mx - 150, my + dy, mz) * soften(Box(20, 18, 200), 4), 'Stainless steel', 'rf-source')
det('RF N-type connector', Pos(mx, my + 170, mz + 120) * along_y * hex_prism(22, 40), 'Stainless steel', 'rf-source')
det('RF coax', cable([(mx, my + 190, mz + 120), (mx + 60, my + 320, mz + 60), (-640, -250, sz + 150)], 12), 'Cable jacket', 'rf-source')
for dz in (-380, 0, 380):   # stiffening ribs on the target chamber, lower half only (upper half is cut)
    rib = Pos(0, 0, tz + dz) * ring(CH['shell'][1], CH['shell'][1] + 22, 30)
    det('Chamber stiffening rib', rib - Pos(0, 1500, 0) * Box(3000, 3000, 8000), 'Stainless steel', 'beamline')
for z in (tz - 380, tz + 380):
    det('Chamber utility port', Pos(-CH['shell'][1] - 50, -300, z) * to_minus_x * ring(35, 45, 100), 'Stainless steel', 'beamline')
    det('Chamber utility blank', Pos(-CH['shell'][1] - 108, -300, z) * to_minus_x * bolted_ring(0, 70, 16, 58, 6, 5), 'Stainless steel', 'beamline')

# Cutaway: upper half (y > 0) of the vessels removed; flanges and plant detail stay whole.
cut = Pos(0, 1500, 0) * Box(3000, 3000, 8000)
out = m.export(cut=cut, tolerance=.3, angular=.25, web=(1.5, .5), cut_planes=[('y', 0)])
print(f'beam-target: {len(m.parts)} parts -> {out}')
