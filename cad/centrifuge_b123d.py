"""Marathon-style plasma centrifuge as parametric CAD (build123d / OCCT), driven by cad/params/centrifuge.json.

  cad/.venv/bin/python cad/centrifuge_b123d.py

Same nine-module topology the web viewer loads (fuel-assembly.ts): one pressure boundary scaled by length,
two vacuum end assemblies, four solenoid packs and two isolation saddles, each placed at an axial anchor.
Writes cad/out/centrifuge/ (STEP, per-part STL, cutaway STL, parts.json). Vessel radius and length are the
accepted model inputs; everything else is illustrative and is labelled so in parts.json.
"""
import json
import math

from build123d import Box, Cylinder, Pos, Rot

from cadkit import (ROOT, TAU, Model, along, bolt_heads, bolted_ring, cable, half_ring, helical_winding, hex_prism,
                    ring, soften, turbopump)

P = json.loads((ROOT / 'params' / 'centrifuge.json').read_text())
I = P['illustrative']
R, L = P['accepted']['radiusM'] * 1000, P['accepted']['lengthM'] * 1000
F, E, FT, C, S = I['flange'], I['endPlate'], I['feedthroughs'], I['coils'], I['saddles']
mm = lambda metres: metres * 1000

m = Model('centrifuge', P['basis'])
common = {'referenceRadiusM': R / 1000, 'referenceLengthM': L / 1000}

# Pressure boundary: the one module the viewer stretches with length.
wall = m.module('Pressure boundary', L / 2, anchorFraction=.5, scaleMode='length', coilPack=0, **common)
m.add(wall, 'Vessel pressure wall', ring(R, R * (1 + I['wallThicknessFraction']), L), 'Stainless steel', 'vessel', illustrative=False, web_tessellation=(0.03, 0.05))

# Vacuum ends. d points out of the vessel.
for anchor in (0, 1):
    d = -1 if anchor == 0 else 1
    end = m.module('Vacuum end assembly', anchor * L, anchorFraction=anchor, scaleMode='radius', coilPack=0, **common)
    studs = [(R * F['studCircleFraction'] * math.cos(TAU * i / F['studs']),
              R * F['studCircleFraction'] * math.sin(TAU * i / F['studs'])) for i in range(F['studs'])]
    feeds = [(sx * R * FT['xFraction'], R * FT['yFraction']) for sx in (-1, 1)]
    stud_r = mm(F['studRadiusM'])

    flange = soften(ring(R, R * F['outerFraction'], mm(F['thicknessM'])), 1.0)
    for x, y in studs:
        flange -= Pos(x, y, 0) * Cylinder(stud_r + .2, 20)
    m.add(end, 'Beveled vacuum flange', flange, 'Stainless steel', 'vessel')
    m.add(end, 'Recessed metallic seal', Pos(0, 0, d * 6.6) * ring(R * 1.025, R * 1.055, 1.2), 'Seal alloy', 'vessel')

    plate = soften(ring(mm(E['innerRadiusM']), R * E['outerFraction'], mm(E['thicknessM'])), .6)
    for x, y in studs:
        plate -= Pos(x, y, 0) * Cylinder(stud_r + .2, 20)
    for x, y in feeds:
        plate -= Pos(x, y, 0) * Cylinder(mm(FT['boreRadiusM']), 20)
    m.add(end, 'End retaining plate', Pos(0, 0, d * mm(E['offsetM'])) * plate, 'Stainless steel', 'vessel')

    m.add(end, 'Axial service port', Pos(0, 0, d * 24) * ring(9, 12, 26), 'Stainless steel', 'feed')
    m.add(end, 'Service compression nut', Pos(0, 0, d * 39) * hex_prism(16, 8, bore=9), 'Stainless steel', 'feed')

    for x, y in studs:
        m.add(end, 'Flange stud', Pos(x, y, 0) * Cylinder(stud_r, 34), 'Stainless steel', 'vessel')
        for side in (-1, 1):
            outer = side == d
            m.add(end, 'Captive washer', Pos(x, y, side * (13.35 if outer else 7)) * ring(1.9, 3.4, .7), 'Seal alloy', 'vessel')
            m.add(end, 'Hex flange nut', Pos(x, y, side * (15.2 if outer else 9)) * hex_prism(3, 2.8, bore=stud_r), 'Stainless steel', 'vessel')

    for x, y in feeds:
        at = lambda z, solid: Pos(x, y, d * z) * solid
        m.add(end, 'HV feedthrough flange', at(15, ring(6.2, 12, 4)), 'Stainless steel', 'insulators')
        m.add(end, 'HV alumina feedthrough', at(22, ring(2, 6, 34)), 'Alumina', 'insulators')
        for z in (19, 25, 31):
            m.add(end, 'Ceramic creepage rib', at(z, soften(ring(5, 9, 2), .4)), 'Alumina', 'insulators')
        m.add(end, 'Drive terminal pin', at(28, Cylinder(2, 43)), 'Copper', 'electrodes')

# Solenoid packs: a true helical copper winding on a grooved alumina former.
for anchor in C['anchors']:
    coil = m.module('Solenoid pack', anchor * L, anchorFraction=anchor, scaleMode='radius', coilPack=1, **common)
    r_in, r_out = R * C['innerFraction'], R * C['outerFraction']
    pitch, turns = mm(C['pitchM']), C['turns']
    m.add(coil, 'Grooved alumina former', soften(ring(R * C['formerInnerFraction'], r_in, mm(C['formerLengthM'])), .5), 'Alumina', 'coils')
    # Viewer: one conductor. Renders: three radial layers with interlayer gaps, as a wound coil really is.
    m.add(coil, 'Copper solenoid turn', helical_winding(r_in, r_out, mm(C['turnAxialM']), pitch, turns), 'Copper', 'coils', render=False)
    layer, gap = (r_out - r_in - 2 * .8) / 3, .8
    for k in range(3):
        a = r_in + k * (layer + gap)
        m.add(coil, 'Copper solenoid layer', helical_winding(a, a + layer, mm(C['turnAxialM']), pitch, turns, corner=.6), 'Copper', 'coils', web=False)
        if k < 2:   # interlayer insulation sheet filling the gap to the next layer
            m.add(coil, 'Interlayer insulation', ring(a + layer + .05, a + layer + gap - .05, pitch * turns + 2), 'Winding insulation', 'coils', web=False)
    for z in (-20, 20):
        m.add(coil, 'Solenoid retaining cheek', Pos(0, 0, z) * soften(ring(R * 1.065, R * 1.25, 2), .4), 'Structural steel', 'coils')
    lead_z = pitch * turns / 2
    for side in (-1, 1):
        m.add(coil, 'Coil bus tab', Pos(R * 1.27, 0, side * lead_z) * Box(23, 8, 4), 'Copper', 'coils')
        m.add(coil, 'Coil binding post', Pos(R * 1.35, 0, side * lead_z) * hex_prism(3, 14), 'Copper', 'coils')
        m.add(coil, 'Terminal isolation washer', Pos(R * 1.35, 0, side * 23) * ring(3.1, 6, 2), 'Alumina', 'insulators')

# Saddles hold the vessel from below on ceramic isolation pads.
for anchor in S['anchors']:
    saddle = m.module('Isolation saddle', anchor * L, anchorFraction=anchor, scaleMode='radius', coilPack=0, **common)
    m.add(saddle, 'Vessel saddle strap', half_ring(R * 1.05, R * 1.09, 25), 'Structural steel', 'vessel')
    for x in (-R * S['footXFraction'], R * S['footXFraction']):
        m.add(saddle, 'Machined saddle foot', Pos(x, -R * 1.08, 0) * Box(25, 90, 45), 'Structural steel', 'vessel')
        m.add(saddle, 'Ceramic isolation pad', Pos(x, -R * 1.44, 0) * Box(33, 4, 50), 'Alumina', 'vessel')
        m.add(saddle, 'Saddle fixing bolt', Pos(x, -R * 1.2, 0) * Rot(90, 0, 0) * hex_prism(3, 47), 'Stainless steel', 'vessel')

# Render-only plant detail (left out of the browser GLB): what the hardware around a real vessel looks like.
# All placed in the pressure-boundary module, whose local origin is the vessel centre.
det = lambda name, solid, material, component, **k: m.add(wall, name, solid, material, component, web=False, **k)
for z in (-.21 * L, 0, .21 * L):
    det('Stiffening ring weld', Pos(0, 0, z) * soften(ring(R * 1.044, R * 1.08, 8), .8), 'Stainless steel', 'vessel')
# Pumping port at -30 degrees with a CF flange and a turbomolecular pump.
port = lambda part: along(-30, part)
det('Pump port tube', port(Pos(0, 0, R + 45) * ring(26, 30, 90)), 'Stainless steel', 'vessel')
det('Pump port flange', port(Pos(0, 0, R + 90) * bolted_ring(26, 57, 14, 46, 8, 3.4)), 'Stainless steel', 'vessel')
for head in bolt_heads(46, 8, 4, R + 100):
    det('Pump flange bolt', port(head), 'Stainless steel', 'vessel', cut=False)
det('Turbomolecular pump', port(Pos(0, 0, R + 97) * turbopump(52, 120)), 'Pump housing', 'vessel', cut=False)
# Gauge head at -60 degrees, a quarter of the way along.
gauge = lambda part: Pos(0, 0, -.2 * L) * along(-62, part)
det('Gauge port', gauge(Pos(0, 0, R + 30) * ring(9, 12, 60)), 'Stainless steel', 'vessel')
det('Gauge flange', gauge(Pos(0, 0, R + 60) * bolted_ring(9, 22, 8, 17, 6, 2)), 'Stainless steel', 'vessel')
det('Ionisation gauge head', gauge(Pos(0, 0, R + 100) * soften(Cylinder(20, 72), 2)), 'Pump housing', 'vessel', cut=False)
# Copper bus between the coil binding posts.
anchors = C['anchors']
lead = mm(C['pitchM']) * C['turns'] / 2
for a, b in zip(anchors, anchors[1:]):
    z0, z1 = (a - .5) * L + lead, (b - .5) * L - lead
    det('Coil bus bar', Pos(R * 1.35, -9, (z0 + z1) / 2) * Box(12, 4, z1 - z0), 'Copper', 'coils', cut=False)
# Drive and signal cables from the near-end feedthroughs down to the bench.
for i, (x, r) in enumerate([(-R * .62, 6), (R * .62, 6), (0, 4)]):
    y0 = -R * .64 if i < 2 else 0
    z0 = -L / 2 - 50
    det('Drive cable', cable([(x, y0, z0), (x * 1.3, y0 - 40, z0 - 70), (x * 1.5, -R * 1.25, z0 - 60), (x * 1.6, -R * 1.5 - 25, z0 + 40)], r),
        'Cable jacket', 'electrodes', cut=False)
# Inside the vessel: a tungsten liner (the simulator's liner temperature belongs to this part) and, at each end,
# concentric annular electrodes on alumina spacers that drive the radial current.
det('Tungsten liner', ring(R * .93, R * .955, L * .94), 'Tungsten', 'vessel')
for side in (-1, 1):
    for k, (a_, b_) in enumerate([(.18, .32), (.44, .58), (.70, .84)]):
        det('Annular drive electrode', Pos(0, 0, side * (L / 2 - 28)) * soften(ring(R * a_, R * b_, 6), .8), 'Tungsten', 'electrodes')
        det('Electrode alumina spacer', Pos(0, 0, side * (L / 2 - 20)) * ring(R * (a_ + .02), R * (b_ - .02), 10), 'Alumina', 'insulators')
# Bench plate with a tapped-hole grid under the saddles.
plate_y = -R * 1.44 - 2 - 10
bench = Pos(0, plate_y, 0) * soften(Box(440, 20, L + 320), 2)
for x in range(-200, 201, 50):
    for z in range(-int(L / 2) - 150, int(L / 2) + 151, 50):
        bench -= Pos(x, plate_y + 10, z) * Rot(90, 0, 0) * Cylinder(3, 8)   # M6 tapped-hole grid
det('Bench plate', bench, 'Bench', 'vessel', cut=False)

# Cutaway for renders: a window over the middle of the vessel, +x/+y quadrant, ends and last coil left whole.
reach = R * 2
z0, z1 = .12 * L, .72 * L
cut = Pos(reach / 2, reach / 2, (z0 + z1) / 2) * Box(reach, reach, z1 - z0)
out = m.export(cut=cut, cut_planes=[('x', 0), ('y', 0), ('z', z0), ('z', z1)])
print(f'centrifuge: {len(m.parts)} parts in {len(m.modules)} modules -> {out}')
