"""High-detail parametric CAD of the IPR 14-MeV D-T Accelerator Neutron Generator
(build123d / OCCT), driven by cad/params/beam-target.json.

Reference: S. Vala et al., Fusion Engineering and Design 217 (2025) 115158.

  cad/.venv/bin/python cad/beam_target_b123d.py

Mechanical detail iteration:
  - Open steel truss & I-beam support stands with diagonal cross-bracing & leveling pads
  - Radiator-finned oil-filled 350 kV isolation transformers with conservator tanks & bolted covers
  - Visible zigzag Cockcroft-Walton diode-capacitor multiplier ladder inside the 300 kV HVPS
  - Detailed 2.45 GHz SILHI ECRIS with WR340 three-stub tuner, bolted flanges, dual coils & tie-rods
  - Chamfered C-yoke 90-degree bending magnet with beveled race-track coils & brass SMR fiducial spheres
  - Sculpted quadrupole triplets with copper saddle coils & bolted yoke rings
  - Corrugated alumina + titanium-ring NEC acceleration column with corona toroids & triple resistor ladders
  - Eccentric rotating 270 Ci TiT target hub with ribbed motor, rotary cooling union & staggered shield bricks
  - Louvered CompactRIO control cabinets with front status panels & 4x finned 700 L/s TMP + scroll skids
"""
import json
import math

from build123d import Box, Cylinder, Pos, Rot, Sphere, Torus

from cadkit import ROOT, TAU, Model, bolted_ring, cable, ring, soften, turbopump

P = json.loads((ROOT / 'params' / 'beam-target.json').read_text())
BL = P['beamline']
DK = P['hvDeck']
PW = P['power']
ST = P['stationsZ']
AAD = P['aad']

AXIS_Y = BL['axisY']         # 2818 mm
DECK_Y = DK['floorToDeckY']  # 1205 mm
MID_Y = DK['midFlangeY']     # 605 mm

m = Model('beam-target', P['basis'])
facility = m.module('IPR 14-MeV Neutron Generator', 0, beamAxisYMM=AXIS_Y, deckYMM=DECK_Y)


def add(name, solid, material, component, **kwargs):
    kwargs.setdefault('cut', False)
    kwargs.setdefault('web_tessellation', (2.6, 0.55))
    m.add(facility, name, solid, material, component, **kwargs)


along_y = Rot(90, 0, 0)   # cylinder z -> +y (vertical)
along_x = Rot(0, 90, 0)   # cylinder z -> +x (ECRIS leg)


def tube_between_y(x, z, y0, y1, r_out, r_in=0.0):
    h = max(1.0, abs(y1 - y0))
    return Pos(x, (y0 + y1) / 2, z) * along_y * ring(r_in, r_out, h)


def tube_z(x, y, z0, z1, r_out, r_in=0.0):
    return Pos(x, y, (z0 + z1) / 2) * ring(r_in, r_out, max(1.0, abs(z1 - z0)))


def tube_x(x0, x1, y, z, r_out, r_in=0.0):
    return Pos((x0 + x1) / 2, y, z) * along_x * ring(r_in, r_out, max(1.0, abs(x1 - x0)))


def truss_pedestal(name, cx, cz, width_x, depth_z, y_base, y_top, component):
    """Open architectural steel truss stand with 4 corner legs, base pads, top plate & cross-rails."""
    h = y_top - y_base
    if h < 120:
        add(f'{name} plinth', Pos(cx, (y_base + y_top) / 2, cz) * Box(width_x, h, depth_z), 'Structural steel', component)
        return
    leg = min(64.0, width_x * 0.14, depth_z * 0.14)
    hx = width_x / 2 - leg / 2
    hz = depth_z / 2 - leg / 2
    # Top mounting table plate + stiffening skirt
    add(f'{name} top plate', Pos(cx, y_top - 18, cz) * Box(width_x + 30, 36, depth_z + 30), 'Deck steel', component)
    # 4 corner columns + anchored leveling footpads
    for sx in (-1, 1):
        for sz in (-1, 1):
            px, pz = cx + sx * hx, cz + sz * hz
            add(f'{name} leg', Pos(px, y_base + 24 + (h - 60) / 2, pz) * Box(leg, h - 60, leg), 'Structural steel', component)
            add(f'{name} footpad', Pos(px, y_base + 14, pz) * Box(leg * 1.9, 28, leg * 1.9), 'Deck steel', component)
    # Horizontal perimeter cross-braces at 1/3 and 2/3 height
    levels = [y_base + h * 0.28, y_base + h * 0.66] if h > 900 else [y_base + h * 0.45]
    for ly in levels:
        for sz in (-1, 1):
            add(f'{name} brace X', Pos(cx, ly, cz + sz * hz) * Box(width_x - leg, 40, 34), 'Structural steel', component)
        for sx in (-1, 1):
            add(f'{name} brace Z', Pos(cx + sx * hx, ly, cz) * Box(34, 40, depth_z - leg), 'Structural steel', component)


def cf_flange_z(name, x, y, z, r_in, r_out, t, component):
    add(name, Pos(x, y, z) * bolted_ring(r_in, r_out, t, (r_in + r_out) * 0.56, 8, max(5.0, (r_out - r_in) * 0.13)),
        'Stainless steel', component)


def corona_rectangle(name, cx, cz, half_x, half_z, y, tube_r, corner_r, component):
    """6-inch AISI 304 SS corona ring frame with smooth toroidal corners and flange collars."""
    sx = max(20.0, 2 * (half_x - corner_r))
    sz = max(20.0, 2 * (half_z - corner_r))
    for side in (-1, 1):
        add(f'{name} rail X', Pos(cx, y, cz + side * half_z) * along_x * Cylinder(tube_r, sx), 'Stainless steel', component)
        add(f'{name} rail Z', Pos(cx + side * half_x, y, cz) * Cylinder(tube_r, sz), 'Stainless steel', component)
    for sx_s in (-1, 1):
        for sz_s in (-1, 1):
            qx = cx + sx_s * (half_x - corner_r)
            qz = cz + sz_s * (half_z - corner_r)
            elbow = (Pos(qx, y, qz) * along_y * Torus(corner_r, tube_r)) & (
                Pos(qx + sx_s * corner_r * 0.65, y, qz + sz_s * corner_r * 0.65)
                * Box(corner_r * 1.4, tube_r * 2.5, corner_r * 1.4)
            )
            add(f'{name} corner', elbow, 'Stainless steel', component)


def ribbed_insulator_stack(name, x, z, y0, y1, r_core, r_shed, n_sheds, material, component):
    """Alternating large/small shed ribbed porcelain/alumina HV insulator for realistic creepage profile."""
    h = y1 - y0
    add(f'{name} core', tube_between_y(x, z, y0, y1, r_core), material, component)
    for k in range(n_sheds):
        yk = y0 + h * (k + 0.5) / n_sheds
        r_s = r_shed if k % 2 == 0 else (r_core + (r_shed - r_core) * 0.68)
        add(f'{name} shed', tube_between_y(x, z, yk - 12, yk + 12, r_s, r_core * 0.92), material, component)


def quadrupole_module(prefix, z_center, y_axis, base_y, component, stand_component):
    """Detailed quadrupole magnet: laminated yoke with end-plates, 4 poles, 4 copper coils, alignment fiducials & open truss stand."""
    yoke_len = 205.0
    r_yoke_in = 148.0
    r_yoke_out = 216.0
    add(f'{prefix} yoke', Pos(0, y_axis, z_center) * soften(ring(r_yoke_in, r_yoke_out, yoke_len), 6), 'Magnet yoke', component)
    # Bolted stainless end-clamping rings
    for sz in (-1, 1):
        add(f'{prefix} clamp ring', Pos(0, y_axis, z_center + sz * (yoke_len / 2 + 8)) * ring(r_yoke_in + 12, r_yoke_out + 8, 16),
            'Stainless steel', component)
    for k in range(4):
        ang = 45 + 90 * k
        rad = math.radians(ang)
        px = math.cos(rad) * 100.0
        py = y_axis + math.sin(rad) * 100.0
        add(f'{prefix} pole', Pos(px, py, z_center) * Rot(0, 0, ang) * Box(94, 44, yoke_len * 0.92), 'Magnet yoke', component)
        cx = math.cos(rad) * 116.0
        cy = y_axis + math.sin(rad) * 116.0
        add(f'{prefix} coil', Pos(cx, cy, z_center) * Rot(0, 0, ang) * Box(52, 88, yoke_len + 36), 'Copper', component)
    # Brass alignment fiducial sphere on top of yoke
    add(f'{prefix} fiducial', Pos(0, y_axis + r_yoke_out + 18, z_center) * Sphere(14), 'TiT', component)
    # Open twin-column truss stand
    cradle_top = y_axis - r_yoke_out
    add(f'{prefix} saddle', Pos(0, cradle_top - 26, z_center) * Box(360, 52, 160), 'Deck steel', stand_component)
    truss_pedestal(f'{prefix} stand', 0, z_center, 340, 175, base_y, cradle_top - 52, stand_component)


def vacuum_station(label, x, z, y_top, base_y, component):
    """700 L/s finned TMP hanging under CF160 flange + foreline valve + 15 m3/h oil-free scroll pump skid."""
    add(f'{label} pump neck', tube_between_y(x, z, y_top - 210, y_top, 92, 82), 'Stainless steel', component)
    add(f'{label} CF160 flange', Pos(x, y_top - 210, z) * along_y * bolted_ring(82, 126, 26, 108, 8, 6), 'Stainless steel', component)
    add(f'{label} 700 L/s TMP', Pos(x, y_top - 225, z) * Rot(90, 0, 0) * turbopump(108, 315, fins=8), 'Pump housing', component)
    # Full-range vacuum gauge sticking out from pump tee
    add(f'{label} vacuum gauge', tube_x(x - 180, x - 90, y_top - 110, z, 22), 'Stainless steel', component)
    scroll_x = x + 315
    scroll_y = base_y + 185
    add(f'{label} isolation valve', Pos(x, y_top - 590, z) * Box(84, 84, 84), 'Stainless steel', component)
    pts = [
        (x, y_top - 630, z),
        (x + 95, base_y + 390, z),
        (scroll_x - 75, scroll_y + 125, z),
        (scroll_x, scroll_y + 95, z),
    ]
    add(f'{label} foreline', cable(pts, 21), 'Stainless steel', component)
    # Scroll pump body with cooling fins + drive motor + Pirani gauge + steel skid
    add(f'{label} scroll body', Pos(scroll_x, scroll_y, z) * Box(290, 230, 210), 'Pump housing', component)
    add(f'{label} scroll motor', Pos(scroll_x + 195, scroll_y, z) * along_x * Cylinder(88, 170), 'Coolant hardware', component)
    add(f'{label} Pirani gauge', tube_between_y(scroll_x - 80, z, scroll_y + 115, scroll_y + 205, 16), 'Stainless steel', component)
    add(f'{label} pump skid', Pos(scroll_x + 40, base_y + 26, z) * Box(520, 52, 290), 'Structural steel', component)


# ==============================================================================
# 1. ISOLATION TRANSFORMERS (#1) — 350 kV, 30 kVA (2x 7.5 kVA + 1x 15 kVA)
#    With cooling radiator fins, oil conservators, bolted covers, bushings & 4-in pipe
# ==============================================================================
tr_tops = []
for tr in PW['isolationTransformers']:
    tx, tz, rad, h = tr['x'], tr['z'], tr['radius'], tr['height']
    add(f"{tr['name']} tank", tube_between_y(tx, tz, 45, 45 + h, rad), 'Transformer red', 'isolation-transformer')
    # Vertical external oil-cooling radiator fins around cylinder perimeter
    for k in range(10):
        ang = TAU * k / 10
        fx = tx + math.cos(ang) * (rad + 22)
        fz = tz + math.sin(ang) * (rad + 22)
        add(f"{tr['name']} radiator fin", Pos(fx, 45 + h * 0.5, fz) * Rot(0, math.degrees(-ang), 0) * Box(48, h * 0.78, 14),
            'Transformer red', 'isolation-transformer')
    add(f"{tr['name']} base plinth", tube_between_y(tx, tz, 0, 45, rad + 55), 'Structural steel', 'isolation-transformer')
    add(f"{tr['name']} bolted cover", Pos(tx, 58 + h, tz) * along_y * bolted_ring(rad * 0.4, rad + 36, 30, rad + 18, 12, 7),
        'Deck steel', 'isolation-transformer')
    # Side-mounted cylindrical oil conservator expansion drum
    add(f"{tr['name']} conservator", Pos(tx, h + 185, tz - rad - 85) * along_x * Cylinder(68, 280), 'Transformer red', 'isolation-transformer')
    add(f"{tr['name']} conservator pipe", tube_between_y(tx, tz - rad - 55, h + 65, h + 165, 16), 'Stainless steel', 'isolation-transformer')
    # Tall shedded HV porcelain bushing + spun corona toroid + terminal post
    b_top = 75 + h + 750
    ribbed_insulator_stack(f"{tr['name']} bushing", tx, tz, 75 + h, b_top, 64, 114, 9, 'Porcelain', 'isolation-transformer')
    add(f"{tr['name']} corona toroid", Pos(tx, b_top + 48, tz) * along_y * Torus(162, 42), 'Stainless steel', 'isolation-transformer')
    add(f"{tr['name']} top cap", tube_between_y(tx, tz, b_top, b_top + 80, 62), 'Stainless steel', 'isolation-transformer')
    tr_tops.append((tx, b_top + 48, tz))

common_y = tr_tops[2][1]
add('Transformer common HV bus', tube_x(tr_tops[0][0], tr_tops[2][0], common_y, tr_tops[0][2], 32), 'Stainless steel', 'isolation-transformer')
for tx, ty, tz in tr_tops:
    if abs(ty - common_y) > 5:
        add('Transformer riser stub', tube_between_y(tx, tz, ty, common_y, 28), 'Stainless steel', 'isolation-transformer')
pipe_r = PW['conduitOD'] / 2
pipe_pts = [
    (tr_tops[2][0], common_y, tr_tops[2][2]),
    (tr_tops[2][0] + 120, common_y - 220, -3050),
    (820, DECK_Y + 520, -2450),
    (820, DECK_Y + 520, -1900),
]
add('4-inch equipotential power conduit', cable(pipe_pts, pipe_r), 'Stainless steel', 'isolation-transformer')

# ==============================================================================
# 2. 300 kV, 50 mA COCKCROFT-WALTON HVPS (#2, FUG)
#    Visible twin capacitor columns + zigzag HV diode multiplier ladder + corona rings + dome
# ==============================================================================
hv = PW['hvps']
hx, hz, hr, hh = hv['x'], hv['z'], hv['radius'], hv['height']
add('HVPS base cabinet', Pos(hx, 260, hz) * Box(940, 520, 940), 'Cabinet slate', 'hvps')
add('HVPS control bezel', Pos(hx - 472, 340, hz) * Box(16, 220, 420), 'Coolant hardware', 'hvps')
# Three vertical structural/capacitor columns of the Cockcroft-Walton cascade
col_r = 165.0
col_coords = [(hx + col_r * math.cos(TAU * i / 3), hz + col_r * math.sin(TAU * i / 3)) for i in range(3)]
for cx_c, cz_c in col_coords:
    add('HVPS capacitor column', tube_between_y(cx_c, cz_c, 520, hh - 300, 56), 'Alumina', 'hvps')
# 8 cascade stages: stainless anti-corona grading toroids + diagonal HV diode rectifier bars!
n_stages = 8
stage_ys = [660 + k * ((hh - 1020) / (n_stages - 1)) for k in range(n_stages)]
for k, yk in enumerate(stage_ys):
    add('HVPS cascade grading ring', Pos(hx, yk, hz) * along_y * Torus(hr * 1.18, 30), 'Stainless steel', 'hvps')
    # Diode bridge zigzagging between columns k and k+1
    if k < n_stages - 1:
        a = col_coords[k % 3]
        b = col_coords[(k + 1) % 3]
        add('HVPS diode stage bar', cable([(a[0], yk, a[1]), (b[0], stage_ys[k + 1], b[1])], 16), 'Copper', 'hvps')
        c = col_coords[(k + 2) % 3]
        add('HVPS resistor damping bar', cable([(b[0], yk, b[1]), (c[0], stage_ys[k + 1], c[1])], 12), 'Resistor green', 'hvps')

# Spun stainless 300 kV top corona dome + HV damping busbar to isolation transformer common terminal
add('HVPS 300 kV corona dome', Pos(hx, hh - 205, hz) * along_y * Torus(hr * 1.32, 92), 'Stainless steel', 'hvps')
add('HVPS dome cap', tube_between_y(hx, hz, hh - 285, hh - 120, hr * 1.25), 'Stainless steel', 'hvps')
hv_link_pts = [
    (hx - hr * 1.2, hh - 205, hz),
    (1280, hh - 255, -3650),
    (tr_tops[2][0] + 90, common_y + 120, tr_tops[2][2]),
    (tr_tops[2][0], common_y, tr_tops[2][2]),
]
add('HVPS 300 kV output bus', cable(hv_link_pts, 32), 'Stainless steel', 'hvps')

# ==============================================================================
# 5, 6, 7. HV DECK SUPPORT (#5), BLEEDER (#6), HV DECK & CORONA CAGE (#7)
# ==============================================================================
dcx, dcz = DK['centerX'], DK['centerZ']
dhx, dhz = DK['widthX'] / 2, DK['lengthZ'] / 2
for idx, (ix, iz) in enumerate(DK['insulatorPositions']):
    add(f'Insulator {idx + 1} floor flange', Pos(ix, 28, iz) * along_y * bolted_ring(70, 175, 52, 148, 8, 8), 'Structural steel', 'hv-support')
    ribbed_insulator_stack(f'Insulator {idx + 1} lower', ix, iz, 55, MID_Y - 30, 82, 138, 6, 'Porcelain', 'hv-support')
    add(f'Insulator {idx + 1} 150 kV mid flange', Pos(ix, MID_Y, iz) * along_y * bolted_ring(60, 175, 58, 148, 8, 8), 'Stainless steel', 'hv-support')
    ribbed_insulator_stack(f'Insulator {idx + 1} upper', ix, iz, MID_Y + 30, DECK_Y - 60, 82, 138, 6, 'Porcelain', 'hv-support')
    add(f'Insulator {idx + 1} top flange', tube_between_y(ix, iz, DECK_Y - 60, DECK_Y - 10, 172), 'Stainless steel', 'hv-support')

add('PTFE stand column', tube_between_y(0, 980, 40, DECK_Y - 40, 110), 'PTFE', 'hv-support')
add('PTFE stand base', tube_between_y(0, 980, 0, 40, 168), 'Structural steel', 'hv-support')

# Bleeder resistor (#6) with 150 kV mid tap, corona cap & deck busbar
bl = PW['bleeder']
add('Bleeder resistor base', tube_between_y(bl['x'], bl['z'], 0, 45, 150), 'Structural steel', 'bleeder-resistor')
ribbed_insulator_stack('Bleeder resistor stack', bl['x'], bl['z'], 45, DECK_Y - 45, bl['radius'], bl['radius'] + 34, 11, 'Alumina', 'bleeder-resistor')
add('Bleeder 150 kV mid tap', Pos(bl['x'], MID_Y, bl['z']) * along_y * Torus(138, 22), 'Stainless steel', 'bleeder-resistor')
add('Bleeder 300 kV corona cap', Pos(bl['x'], DECK_Y + 25, bl['z']) * along_y * Torus(148, 36), 'Stainless steel', 'bleeder-resistor')
add('Bleeder deck strap', Pos((bl['x'] + (dcx - dhx)) / 2, DECK_Y + 25, bl['z']) * Box(abs(bl['x'] - (dcx - dhx)) + 120, 24, 58), 'Stainless steel', 'bleeder-resistor')

# HV Deck structural frame, under-deck cross-girders, and deck surface plate
add('HV deck floor plate', Pos(dcx, DECK_Y - 18, dcz) * Box(DK['widthX'] - 240, 36, DK['lengthZ'] - 240), 'Deck steel', 'hv-deck')
for side in (-1, 1):
    add('HV deck perimeter beam Z', Pos(dcx + side * (dhx - 140), DECK_Y - 78, dcz) * Box(95, 110, DK['lengthZ'] - 220), 'Structural steel', 'hv-deck')
    add('HV deck perimeter beam X', Pos(dcx, DECK_Y - 78, dcz + side * (dhz - 140)) * Box(DK['widthX'] - 220, 110, 95), 'Structural steel', 'hv-deck')
for gx in (-900, 0, 900):
    add('HV deck sub-girder', Pos(dcx + gx, DECK_Y - 78, dcz) * Box(70, 90, DK['lengthZ'] - 320), 'Structural steel', 'hv-deck')

corona_r = DK['coronaTubeOD'] / 2
corona_rectangle('150 kV mid corona ring', dcx, dcz, dhx, dhz, MID_Y, corona_r * 0.72, 260, 'hv-deck')
corona_rectangle('300 kV lower corona ring', dcx, dcz, dhx, dhz, DECK_Y + 55, corona_r, 300, 'hv-deck')
corona_rectangle('300 kV upper corona cage', dcx, dcz, dhx, dhz, DK['totalHeight'] - 105, corona_r, 300, 'hv-deck')
for sx in (-1, 1):
    for sz in (-1, 1):
        px = dcx + sx * (dhx - 85)
        pz = dcz + sz * (dhz - 85)
        add('HV cage vertical post', tube_between_y(px, pz, DECK_Y + 55, DK['totalHeight'] - 105, corona_r * 0.82), 'Stainless steel', 'hv-deck')

# HV Deck power distribution board & water chiller with animated 3D fan blades + side louvers
add('HV deck distribution board', Pos(940, DECK_Y + 620, -1720) * Box(420, 1240, 560), 'Cabinet slate', 'hv-deck')
for k in range(4):
    add('HV dist panel louver', Pos(724, DECK_Y + 260 + k * 230, -1720) * Box(14, 150, 420), 'Deck steel', 'hv-deck')
add('HV deck water chiller', Pos(960, DECK_Y + 520, -960) * Box(620, 1040, 740), 'Coolant hardware', 'hv-deck')
for k in range(5):
    add('Chiller intake grille', Pos(646, DECK_Y + 220 + k * 140, -960) * Box(14, 52, 560), 'Structural steel', 'hv-deck')
add('Chiller top fan shroud', tube_between_y(960, -960, DECK_Y + 1040, DECK_Y + 1118, 228, 196), 'Deck steel', 'hv-deck')
# Real 3D 6-blade chiller fan rotor (exported as separate spinning glTF node!)
add('rotor_chiller_fan hub', tube_between_y(960, -960, DECK_Y + 1055, DECK_Y + 1105, 52), 'Stainless steel', 'hv-deck')
for k in range(6):
    ang = k * 60
    rad = math.radians(ang)
    bx = 960 + math.cos(rad) * 115
    bz = -960 + math.sin(rad) * 115
    add('rotor_chiller_fan blade', Pos(bx, DECK_Y + 1082, bz) * Rot(18, -ang, 0) * Box(135, 10, 44), 'Stainless steel', 'hv-deck')
# Chiller braided coolant hoses feeding ECRIS & 90-deg magnet coils
add('Chiller supply hose', cable([(650, DECK_Y + 620, -1120), (320, DECK_Y + 460, -1240), (-120, DECK_Y + 680, -1240), (-220, AXIS_Y - 210, -1180)], 18), 'Coolant hardware', 'hv-deck')
add('Chiller return hose', cable([(650, DECK_Y + 520, -860), (260, DECK_Y + 380, -1040), (-580, DECK_Y + 620, -1380), (-780, AXIS_Y - 190, -1400)], 18), 'Coolant hardware', 'hv-deck')

# ==============================================================================
# 3. 2.45 GHz SILHI ECRIS & EXTRACTION SOLENOID (#3)
#    WR340 waveguide + 3-stub tuner + copper plasma chamber + coils + open truss table
# ==============================================================================
ez = BL['ecrisZ']
add('2.45 GHz magnetron head', Pos(-1695, AXIS_Y + 265, ez) * Box(250, 250, 240), 'Cabinet slate', 'ecris')
add('WR340 microwave waveguide', Pos(-1625, AXIS_Y + 130, ez) * Box(108, 255, 92), 'Copper', 'ecris')
add('WR340 microwave elbow', Pos(-1565, AXIS_Y, ez) * Box(175, 92, 92), 'Copper', 'ecris')
# Three-stub microwave impedance tuner knobs along the waveguide
for k in range(3):
    add('WR340 stub tuner', tube_between_y(-1605 + k * 42, ez, AXIS_Y + 46, AXIS_Y + 128, 13), 'Stainless steel', 'ecris')
# Plasma chamber + hexapole yoke + dual axial copper coils + tie rods
add('ECRIS plasma chamber', tube_x(-1480, -1160, AXIS_Y, ez, 105, 82), 'Copper', 'ecris')
add('ECRIS magnetic hexapole yoke', tube_x(-1450, -1180, AXIS_Y, ez, 175, 108), 'Magnet yoke', 'ecris')
add('ECRIS axial coil A', tube_x(-1435, -1345, AXIS_Y, ez, 218, 175), 'Copper', 'ecris')
add('ECRIS axial coil B', tube_x(-1285, -1195, AXIS_Y, ez, 218, 175), 'Copper', 'ecris')
for ang in (45, 135, 225, 315):
    rad = math.radians(ang)
    add('ECRIS yoke tie-rod', tube_x(-1470, -1165, AXIS_Y + math.sin(rad) * 202, ez + math.cos(rad) * 202, 12), 'Stainless steel', 'ecris')
# Deuterium gas feed line + mass flow controller
add('Deuterium gas feed', tube_between_y(-1390, ez - 140, DECK_Y + 680, AXIS_Y - 120, 15), 'Stainless steel', 'ecris')
add('Deuterium MFC unit', Pos(-1390, DECK_Y + 620, ez - 140) * Box(145, 175, 145), 'Cabinet slate', 'ecris')
# Ribbed alumina 38 kV extraction insulator + bolted flanges
add('ECRIS extraction ceramic', tube_x(-1155, -1015, AXIS_Y, ez, 148, 114), 'Alumina', 'ecris')
for ex_x in (-1120, -1085, -1050):
    add('ECRIS extraction shed', tube_x(ex_x - 10, ex_x + 10, AXIS_Y, ez, 168, 144), 'Alumina', 'ecris')
add('ECRIS extraction flange A', Pos(-1160, AXIS_Y, ez) * along_x * bolted_ring(80, 188, 28, 162, 8, 7), 'Stainless steel', 'ecris')
add('ECRIS extraction flange B', Pos(-1010, AXIS_Y, ez) * along_x * bolted_ring(80, 188, 28, 162, 8, 7), 'Stainless steel', 'ecris')
# LEBT Solenoid Magnet (180-240 A) with chamfered iron shroud & exposed copper winding slot
add('LEBT solenoid vacuum chamber', tube_x(-1000, -540, AXIS_Y, ez, 96, 84), 'Stainless steel', 'ecris')
add('LEBT solenoid iron yoke', Pos(-780, AXIS_Y, ez) * along_x * soften(ring(132, 248, 285), 8), 'Magnet yoke', 'ecris')
add('LEBT solenoid copper winding', tube_x(-895, -665, AXIS_Y, ez, 214, 134), 'Copper', 'ecris')
# Open steel truss table on HV deck
truss_pedestal('ECRIS table', -1140, ez, 1080, 520, DECK_Y, AXIS_Y - 250, 'ecris')
vacuum_station('LEBT-1', -620, ez - 255, AXIS_Y - 85, DECK_Y, 'vacuum-system')

# ==============================================================================
# 4. 90-DEGREE BENDING MAGNET (MASS ANALYZER) (#4)
#    Beveled C-yoke, curved vacuum chamber, copper race-track coils, 4 brass SMR fiducials & open truss stand
# ==============================================================================
bcx, bcz, b_rad = BL['bendCenterX'], BL['bendCenterZ'], BL['bendRadius']
bend_chamber = (Pos(bcx, AXIS_Y, bcz) * along_y * ring(b_rad - 62, b_rad + 115, 124)) & (
    Pos(bcx + 340, AXIS_Y, bcz - 340) * Box(720, 180, 720)
)
add('90 deg analyzer vacuum chamber', bend_chamber, 'Stainless steel', 'bending-magnet')
add('Molecular ion beam dump', Pos(-95, AXIS_Y, -1355) * Rot(0, -45, 0) * Cylinder(58, 220), 'Copper', 'bending-magnet')
for y_side in (-1, 1):
    pole_y = AXIS_Y + y_side * 102
    pole = (Pos(bcx, pole_y, bcz) * along_y * ring(b_rad - 115, b_rad + 130, 84)) & (
        Pos(bcx + 340, pole_y, bcz - 340) * Box(760, 110, 760)
    )
    add('90 deg magnet pole shoe', pole, 'Magnet yoke', 'bending-magnet')
    coil_y = AXIS_Y + y_side * 168
    coil = (Pos(bcx, coil_y, bcz) * along_y * ring(b_rad - 150, b_rad + 165, 76)) & (
        Pos(bcx + 340, coil_y, bcz - 340) * Box(820, 100, 820)
    )
    add('90 deg magnet copper coil', coil, 'Copper', 'bending-magnet')
add('90 deg magnet top return yoke', Pos(-220, AXIS_Y + 265, -1180) * Box(780, 115, 780), 'Magnet yoke', 'bending-magnet')
add('90 deg magnet bottom return yoke', Pos(-220, AXIS_Y - 265, -1180) * Box(780, 115, 780), 'Magnet yoke', 'bending-magnet')
add('90 deg magnet back return column', Pos(-540, AXIS_Y, -900) * Box(220, 645, 280), 'Magnet yoke', 'bending-magnet')
# 4 precision laser-tracker alignment fiducial nests + golden SMR spheres (2818 mm datum!)
for fx, fz in ((-480, -1420), (40, -1420), (-480, -900), (40, -900)):
    add('Alignment fiducial nest', tube_between_y(fx, fz, AXIS_Y + 322, AXIS_Y + 358, 20), 'Stainless steel', 'bending-magnet')
    add('Alignment SMR sphere', Pos(fx, AXIS_Y + 372, fz) * Sphere(16), 'TiT', 'bending-magnet')
truss_pedestal('90 deg magnet stand', -220, -1180, 720, 720, DECK_Y, AXIS_Y - 322, 'bending-magnet')

# ==============================================================================
# 8 & 9. LEBT DIAGNOSTIC SYSTEM (#8) & LEBT QUADRUPOLE TRIPLET (#9)
# ==============================================================================
lbds = ST['lebtBds']
add('LEBT beam pipe entrance', tube_z(0, AXIS_Y, BL['bendExitZ'], lbds - 210, 62, 54), 'Stainless steel', 'beamline-hardware')
cf_flange_z('LEBT BDS front flange', 0, AXIS_Y, lbds - 210, 54, 112, 24, 'lebt-bds')
add('LEBT diagnostic vacuum tank', Pos(0, AXIS_Y, lbds) * Box(360, 380, 420), 'Stainless steel', 'lebt-bds')
add('LEBT diagnostic viewport frame', Pos(-186, AXIS_Y, lbds) * along_x * bolted_ring(76, 115, 20, 98, 8, 5), 'Stainless steel', 'lebt-bds')
add('LEBT diagnostic glass viewport', Pos(-192, AXIS_Y, lbds) * along_x * Cylinder(78, 14), 'Glass', 'lebt-bds')
# Reciprocating X-Y emittance slit actuator (exported as dedicated animated glTF node!)
add('actuator_lebt_slit rod', tube_between_y(0, lbds - 90, AXIS_Y + 190, AXIS_Y + 525, 34), 'Stainless steel', 'lebt-bds')
add('actuator_lebt_slit motor cap', tube_between_y(0, lbds - 90, AXIS_Y + 525, AXIS_Y + 615, 52), 'Coolant hardware', 'lebt-bds')
add('LEBT BPM actuator', tube_between_y(0, lbds + 10, AXIS_Y + 190, AXIS_Y + 465, 34), 'Coolant hardware', 'lebt-bds')
add('LEBT Faraday cup actuator', tube_x(180, 480, AXIS_Y, lbds + 95, 42), 'Copper', 'lebt-bds')
add('LEBT Faraday cup flange', Pos(185, AXIS_Y, lbds + 95) * along_x * bolted_ring(36, 78, 22, 62, 8, 5), 'Stainless steel', 'lebt-bds')
truss_pedestal('LEBT BDS stand', 0, lbds, 380, 360, DECK_Y, AXIS_Y - 190, 'lebt-bds')
vacuum_station('LEBT-2', 0, lbds, AXIS_Y - 190, DECK_Y, 'vacuum-system')

add('LEBT drift beam pipe', tube_z(0, AXIS_Y, lbds + 210, ST['accelStart'], 52, 45), 'Stainless steel', 'beamline-hardware')
for idx, qz in enumerate(ST['lebtQuads']):
    quadrupole_module(f'LEBT Quad Q{idx + 1}', qz, AXIS_Y, DECK_Y, 'lebt-quads', 'lebt-quads')

# ==============================================================================
# 10. 300 kV NEC ACCELERATION COLUMN (#10) — 4 x 75 kV Tubes + Ti Rings + Resistor Ladders
# ==============================================================================
a0, a1 = ST['accelStart'], ST['accelEnd']
n_tubes = 4
tube_len = (a1 - a0) / n_tubes
cf_flange_z('Accel column 300 kV flange', 0, AXIS_Y, a0, 50, 218, 32, 'accel-column')
cf_flange_z('Accel column 0 kV exit flange', 0, AXIS_Y, a1, 50, 218, 32, 'accel-column')

for t in range(n_tubes):
    tz0 = a0 + t * tube_len
    if t > 0:
        add(f'NEC grading toroid {300 - 75 * t} kV', Pos(0, AXIS_Y, tz0) * Torus(232, 24), 'Stainless steel', 'accel-column')
        add(f'NEC stage flange {t}', Pos(0, AXIS_Y, tz0) * ring(62, 202, 20), 'Stainless steel', 'accel-column')
    for k in range(5):
        zk = tz0 + 36 + k * ((tube_len - 72) / 4)
        add(f'NEC tube {t + 1} ceramic insulator', Pos(0, AXIS_Y, zk) * ring(126, 180 if k % 2 == 0 else 160, 42), 'Alumina', 'accel-column')
        add(f'NEC tube {t + 1} Ti bonding ring', Pos(0, AXIS_Y, zk + 23) * ring(124, 184, 5), 'Stainless steel', 'accel-column')
        add(f'NEC tube {t + 1} shaped electrode', Pos(0, AXIS_Y, zk) * ring(46, 124, 14), 'Stainless steel', 'accel-column')

for r_ang in (35, 145, 215, 325):
    rad = math.radians(r_ang)
    rx = math.cos(rad) * 242.0
    ry = AXIS_Y + math.sin(rad) * 242.0
    add('NEC air resistor divider string', tube_z(rx, ry, a0 + 18, a1 - 18, 11), 'Resistor green', 'accel-column')

# ==============================================================================
# 11, 12, 13. MEBT BDS (#11), MEBT QUADS (#12), SWITCHING MAGNET (#13)
# ==============================================================================
gv1 = ST['gateValve1']
mbds = ST['mebtBds']
add('MEBT entry pipe', tube_z(0, AXIS_Y, a1, mbds - 210, 56, 48), 'Stainless steel', 'beamline-hardware')
add('MEBT isolation gate valve 1 body', Pos(0, AXIS_Y, gv1) * Box(210, 290, 88), 'Stainless steel', 'mebt-bds')
add('MEBT gate valve 1 actuator', tube_between_y(0, gv1, AXIS_Y + 145, AXIS_Y + 415, 44), 'Coolant hardware', 'mebt-bds')
add('MEBT diagnostic vacuum tank', Pos(0, AXIS_Y, mbds) * Box(360, 380, 420), 'Stainless steel', 'mebt-bds')
add('MEBT diagnostic viewport frame', Pos(-186, AXIS_Y, mbds) * along_x * bolted_ring(76, 115, 20, 98, 8, 5), 'Stainless steel', 'mebt-bds')
add('MEBT diagnostic viewport', Pos(-192, AXIS_Y, mbds) * along_x * Cylinder(78, 14), 'Glass', 'mebt-bds')
add('MEBT NPCT current transformer', Pos(0, AXIS_Y, mbds - 255) * ring(68, 140, 65), 'Copper', 'mebt-bds')
add('MEBT BPM & Faraday cup actuator', tube_between_y(0, mbds, AXIS_Y + 190, AXIS_Y + 470, 38), 'Stainless steel', 'mebt-bds')
truss_pedestal('MEBT BDS stand', 0, mbds, 460, 420, 0, AXIS_Y - 190, 'beamline-hardware')
vacuum_station('MEBT-3', 0, mbds, AXIS_Y - 190, 0, 'vacuum-system')

add('MEBT quad beam pipe', tube_z(0, AXIS_Y, mbds + 210, ST['switchingMagnet'] - 240, 52, 45), 'Stainless steel', 'beamline-hardware')
for idx, qz in enumerate(ST['mebtQuads']):
    quadrupole_module(f'MEBT Quad Q{idx + 1}', qz, AXIS_Y, 0, 'mebt-quads', 'beamline-hardware')

swz = ST['switchingMagnet']
add('Switching magnet chamber', Pos(0, AXIS_Y, swz) * Box(260, 135, 480), 'Stainless steel', 'switching-magnet')
add('Switching auxiliary port stub', Pos(210, AXIS_Y, swz + 250) * Rot(0, 30, 0) * ring(42, 50, 360), 'Stainless steel', 'switching-magnet')
for y_side in (-1, 1):
    add('Switching magnet pole', Pos(0, AXIS_Y + y_side * 110, swz) * Box(300, 86, 440), 'Magnet yoke', 'switching-magnet')
    add('Switching magnet copper coil', Pos(0, AXIS_Y + y_side * 175, swz) * Box(380, 72, 510), 'Copper', 'switching-magnet')
add('Switching magnet H-frame yoke', Pos(0, AXIS_Y, swz) * (Box(560, 520, 440) - Box(390, 390, 460)), 'Magnet yoke', 'switching-magnet')
add('Switching magnet fiducial', Pos(0, AXIS_Y + 275, swz) * Sphere(16), 'TiT', 'switching-magnet')
truss_pedestal('Switching magnet stand', 0, swz, 520, 460, 0, AXIS_Y - 260, 'beamline-hardware')

# ==============================================================================
# 14. ROTATING TRITIUM TARGET ASSEMBLY (#14) + STAGGERED SHIELD BRICKS (Figs. 17 & 18)
# ==============================================================================
gv2 = ST['gateValve2']
tz = ST['targetFace']
add('Target approach beam pipe', tube_z(0, AXIS_Y, swz + 240, tz - 220, 52, 45), 'Stainless steel', 'beamline-hardware')
add('Target isolation gate valve 2 body', Pos(0, AXIS_Y, gv2) * Box(210, 290, 88), 'Stainless steel', 'mebt-bds')
add('Target gate valve 2 actuator', tube_between_y(0, gv2, AXIS_Y + 145, AXIS_Y + 415, 44), 'Coolant hardware', 'mebt-bds')

add('Tritium target vacuum chamber', tube_z(0, AXIS_Y, tz - 220, tz - 15, 145, 130), 'Stainless steel', 'tritium-target')
cf_flange_z('Target chamber flange', 0, AXIS_Y, tz - 15, 110, 200, 32, 'tritium-target')
# Eccentric rotating target rotor (exported as dedicated spinning glTF node!)
add('rotor_target TiT layer', Pos(0, AXIS_Y, tz - 10) * ring(18, 98, 12), 'TiT', 'tritium-target')
add('rotor_target copper backing', Pos(0, AXIS_Y, tz + 14) * ring(0, 122, 36), 'Copper', 'tritium-target')
for k in range(8):
    a = TAU * k / 8
    add('rotor_target clamp lug', Pos(math.cos(a) * 108, AXIS_Y + math.sin(a) * 108, tz - 14) * Cylinder(11, 16), 'Stainless steel', 'tritium-target')
add('Rotary target housing drum', Pos(0, AXIS_Y, tz + 75) * soften(ring(88, 174, 108), 6), 'Stainless steel', 'tritium-target')
add('Rotary ferrofluidic shaft', tube_z(0, AXIS_Y, tz + 125, tz + 315, 48), 'Stainless steel', 'tritium-target')
# Belt-drive pulley housing & ribbed electric drive motor (Fig. 18)
add('Target belt drive guard', Pos(0, AXIS_Y - 82, tz + 245) * Box(126, 255, 78), 'Deck steel', 'tritium-target')
add('Target drive motor body', tube_z(0, AXIS_Y, tz + 315, tz + 555, 86), 'Coolant hardware', 'tritium-target')
for k in range(6):
    add('Target drive motor fin', Pos(0, AXIS_Y, tz + 345 + k * 34) * ring(84, 102, 10), 'Coolant hardware', 'tritium-target')
# Curved dual chilled-water hoses from rotary union to floor cooling manifold
for sy in (-75, 75):
    add('Target water hose', cable([(135, AXIS_Y + sy, tz + 70), (210, AXIS_Y + sy, tz + 210), (235, AXIS_Y * 0.55, tz + 290), (210, 140, tz + 260)], 16), 'Coolant hardware', 'tritium-target')
add('Target water floor manifold', Pos(210, 95, tz + 260) * Box(130, 140, 220), 'Deck steel', 'tritium-target')

truss_pedestal('Target stand', 0, tz + 185, 500, 580, 0, AXIS_Y - 195, 'beamline-hardware')

# Interlocking borated-polyethylene biological shield brick courses behind target (matching Fig. 18!)
brick_w, brick_h, brick_d = 320, 240, 220
for row in range(13):
    by = 120 + row * (brick_h + 4)
    offset = 110 if row % 2 == 1 else 0
    for col in range(-2, 3):
        bx = col * (brick_w + 5) + offset * (0.5 if col != 2 else 0)
        if abs(bx) < 760:
            add('Borated PE shield brick', Pos(bx, by, tz + 840) * Box(brick_w, brick_h, brick_d), 'PTFE', 'tritium-target')

vacuum_station('Target-4', 0, tz - 120, AXIS_Y - 145, 0, 'vacuum-system')

# ==============================================================================
# NEUTRON & ASSOCIATED ALPHA DIAGNOSTICS
# ==============================================================================
aad_rad = math.radians(180 - AAD['angleDeg'])
aad_len = AAD['distanceMM']
aad_dx = -math.sin(aad_rad) * aad_len
aad_dz = -math.cos(aad_rad) * aad_len
add('Associated Alpha drift tube (200 cm, 150 deg)',
    Pos(aad_dx / 2, AXIS_Y, tz + aad_dz / 2) * Rot(0, 30, 0) * ring(26, 33, aad_len - 160), 'Stainless steel', 'neutron-diagnostics')
add('AAD silicon alpha detector chamber',
    Pos(aad_dx, AXIS_Y, tz + aad_dz) * Rot(0, 30, 0) * Cylinder(74, 165), 'Copper', 'neutron-diagnostics')
add('AAD detector tripod post', tube_between_y(aad_dx, tz + aad_dz, 0, AXIS_Y - 65, 26), 'Structural steel', 'neutron-diagnostics')
add('AAD detector baseplate', tube_between_y(aad_dx, tz + aad_dz, 0, 24, 145), 'Deck steel', 'neutron-diagnostics')
add('Diamond neutron detector head', Pos(-260, AXIS_Y - 80, tz + 110) * Cylinder(32, 115), 'Copper', 'neutron-diagnostics')
add('Diamond detector stand', tube_between_y(-260, tz + 110, 0, AXIS_Y - 110, 18), 'Structural steel', 'neutron-diagnostics')
add('He-3 proportional counter moderator', Pos(520, AXIS_Y - 40, tz + 40) * Box(260, 260, 420), 'PTFE', 'neutron-diagnostics')
add('He-3 detector tube', Pos(520, AXIS_Y - 40, tz + 40) * Cylinder(28, 500), 'Stainless steel', 'neutron-diagnostics')
truss_pedestal('He-3 counter stand', 520, tz + 40, 260, 320, 0, AXIS_Y - 170, 'neutron-diagnostics')

# ==============================================================================
# 3-POTENTIAL CONTROL RACKS & OPTICAL-FIBER BRIDGE (Fig. 2)
# ==============================================================================
add('HV deck CompactRIO & Sigmaphi rack', Pos(960, DECK_Y + 860, 260) * Box(680, 1720, 920), 'Cabinet slate', 'control-system')
for k in range(5):
    add('HV rack instrument module', Pos(614, DECK_Y + 460 + k * 240, 260) * Box(18, 175, 760), 'Deck steel', 'control-system')
    add('HV rack rear louver', Pos(1306, DECK_Y + 460 + k * 240, 260) * Box(16, 120, 740), 'Structural steel', 'control-system')
    add('HV rack side bay panel', Pos(960, DECK_Y + 460 + k * 240, -206) * Box(520, 160, 16), 'Deck steel', 'control-system')
add('HV deck interlock panel', Pos(610, DECK_Y + 1500, 260) * Box(22, 180, 520), 'Coolant hardware', 'control-system')
add('HV deck status beacon', tube_between_y(960, 260, DECK_Y + 1720, DECK_Y + 1840, 32), 'Fiber amber', 'control-system')

add('Ground CompactRIO & MEBT rack', Pos(1480, 960, 3150) * Box(720, 1920, 960), 'Cabinet slate', 'control-system')
for k in range(5):
    add('Ground rack instrument module', Pos(1114, 520 + k * 250, 3150) * Box(18, 185, 800), 'Deck steel', 'control-system')
    add('Ground rack rear louver', Pos(1846, 520 + k * 250, 3150) * Box(16, 130, 780), 'Structural steel', 'control-system')
    add('Ground rack side bay panel', Pos(1480, 520 + k * 250, 2664) * Box(560, 170, 16), 'Deck steel', 'control-system')
add('Ground rack status panel', Pos(1110, 1680, 3150) * Box(22, 180, 520), 'Coolant hardware', 'control-system')
add('Ground rack status beacon', tube_between_y(1480, 3150, 1920, 2040, 32), 'Coolant hardware', 'control-system')

fiber_pts = [
    (960, DECK_Y + 1710, 710),
    (1160, DECK_Y + 1950, 1450),
    (1380, DECK_Y + 1950, 2300),
    (1480, 1910, 2850),
]
add('Optical fiber HV isolation bridge', cable(fiber_pts, 20), 'Fiber amber', 'control-system')

for gx, label in ((1920, 'System ground bus'), (2060, 'Signal ground bus'), (2200, 'Redundant ground bus')):
    add(label, Pos(gx, 14, 1400) * Box(36, 28, 9200), 'Copper', 'beamline-hardware')

out = m.export(
    cut=Pos(0, 0, -99999) * Box(10, 10, 10),
    tolerance=1.4,
    angular=0.38,
    web=(2.6, 0.55),
)
print('CAD_EXPORT_OK', out, 'parts=', len(m.parts), flush=True)
