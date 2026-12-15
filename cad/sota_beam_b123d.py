"""High-detail parametric CAD for the 6 State-of-the-Art (SOTA) Beam-Driven Fusion
alternatives (build123d / OCCT), matching the mechanical craft of beam_target_b123d.py.

Generates 6 standalone STEP + STL assemblies under cad/out/sota-<id>/:
  1. sota-gas-target      — Differential-Pumped Supersonic T2 Gas Target (SHINE / Phoenix)
  2. sota-liquid-lit      — Regenerating LiT / Flowing Liquid-Lithium Jet Target (Marathon / IFMIF)
  3. sota-rfq-linac       — CW Radio-Frequency Quadrupole (RFQ) Accelerator (IFMIF / LIPAc / SARAF)
  4. sota-sic-hvps        — Solid-State SiC/GaN Resonant HVPS + Pressurized SF6/C4F7N Tank
  5. sota-halbach-pm      — All-Permanent-Magnet Halbach ECRIS & Quadrupoles
  6. sota-spin-polarized  — Spin-Polarized Deuteron Beam + 4 K Hyperpolarized Tritium Target

Run:
  cad/.venv/bin/python cad/sota_beam_b123d.py
  cad/.venv/bin/python cad/sota_beam_b123d.py gas-target rfq-linac   # optional subset
"""
import math
import sys

from build123d import Box, Cylinder, Pos, Rot, Sphere, Torus

from cadkit import ROOT, TAU, Model, bolted_ring, cable, hex_prism, ring, soften, turbopump

AXIS_Y = 1850.0  # Common ergonomic beamline height (mm) across all 6 SOTA assemblies
along_y = Rot(90, 0, 0)
along_x = Rot(0, 90, 0)


def tube_y(x, z, y0, y1, r_out, r_in=0.0):
    return Pos(x, (y0 + y1) / 2, z) * along_y * ring(r_in, r_out, max(1.0, abs(y1 - y0)))


def tube_z(x, y, z0, z1, r_out, r_in=0.0):
    return Pos(x, y, (z0 + z1) / 2) * ring(r_in, r_out, max(1.0, abs(z1 - z0)))


def tube_x(x0, x1, y, z, r_out, r_in=0.0):
    return Pos((x0 + x1) / 2, y, z) * along_x * ring(r_in, r_out, max(1.0, abs(x1 - x0)))


def make_adder(m, mod):
    def add(name, solid, material, component, **kwargs):
        kwargs.setdefault('cut', False)
        kwargs.setdefault('web_tessellation', (1.8, 0.48))
        m.add(mod, name, solid, material, component, **kwargs)
    return add


def truss_stand(add, name, cx, cz, wx, dz, y0, y1, comp):
    """Open steel truss pedestal with 4 corner legs, base footpads, top plate & cross-rails."""
    h = y1 - y0
    if h < 120:
        add(f'{name} plinth', Pos(cx, (y0 + y1) / 2, cz) * Box(wx, h, dz), 'Structural steel', comp)
        return
    leg = min(56.0, wx * 0.14, dz * 0.14)
    hx = wx / 2 - leg / 2
    hz = dz / 2 - leg / 2
    add(f'{name} top plate', Pos(cx, y1 - 16, cz) * Box(wx + 24, 32, dz + 24), 'Deck steel', comp)
    for sx in (-1, 1):
        for sz in (-1, 1):
            px, pz = cx + sx * hx, cz + sz * hz
            add(f'{name} leg', Pos(px, y0 + 22 + (h - 54) / 2, pz) * Box(leg, h - 54, leg), 'Structural steel', comp)
            add(f'{name} footpad', Pos(px, y0 + 12, pz) * Box(leg * 1.9, 24, leg * 1.9), 'Deck steel', comp)
    levels = [y0 + h * 0.30, y0 + h * 0.68] if h > 750 else [y0 + h * 0.45]
    for ly in levels:
        for sz in (-1, 1):
            add(f'{name} brace X', Pos(cx, ly, cz + sz * hz) * Box(wx - leg, 34, 28), 'Structural steel', comp)
        for sx in (-1, 1):
            add(f'{name} brace Z', Pos(cx + sx * hx, ly, cz) * Box(28, 34, dz - leg), 'Structural steel', comp)


def cf_flange_z(add, name, x, y, z, r_in, r_out, t, comp):
    add(name, Pos(x, y, z) * bolted_ring(r_in, r_out, t, (r_in + r_out) * 0.56, 8, max(4.5, (r_out - r_in) * 0.12)),
        'Stainless steel', comp)


def cf_flange_y(add, name, x, y, z, r_in, r_out, t, comp):
    add(name, Pos(x, y, z) * along_y * bolted_ring(r_in, r_out, t, (r_in + r_out) * 0.56, 8, max(4.5, (r_out - r_in) * 0.12)),
        'Stainless steel', comp)


def bellows_z(add, name, x, y, z0, z1, r_in, r_out, n_conv, comp):
    """Corrugated vacuum bellows along z."""
    add(f'{name} inner', tube_z(x, y, z0, z1, r_in + 3, r_in), 'Stainless steel', comp)
    dz = (z1 - z0) / n_conv
    for k in range(n_conv):
        zk = z0 + (k + 0.5) * dz
        add(f'{name} conv', Pos(x, y, zk) * ring(r_in, r_out, dz * 0.48), 'Stainless steel', comp)


def shield_wall(add, name, cx, cz, y0, y1, wx, dz, rows, cols, comp, mat='PTFE'):
    """Staggered borated-PE / lead interlocking shield bricks."""
    rh = (y1 - y0) / rows
    cw = wx / cols
    for r in range(rows):
        yc = y0 + (r + 0.5) * rh
        off = 18.0 if r % 2 == 0 else -18.0
        for c in range(cols):
            xc = cx - wx / 2 + (c + 0.5) * cw + off
            add(f'{name} brick', Pos(xc, yc, cz) * Box(cw - 6, rh - 5, dz), mat, comp)


def cabinet(add, name, cx, cz, y0, wx, hy, dz, comp, accent='Fiber amber'):
    """Industrial louvered rack cabinet with status beacon, front recessed frame & indicator strips."""
    add(f'{name} body', Pos(cx, y0 + hy / 2, cz) * Box(wx, hy, dz), 'Cabinet slate', comp)
    add(f'{name} plinth', Pos(cx, y0 + 25, cz) * Box(wx + 24, 50, dz + 24), 'Structural steel', comp)
    for k in range(5):
        ly = y0 + hy * (0.22 + 0.14 * k)
        add(f'{name} louver', Pos(cx - wx / 2 - 6, ly, cz) * Box(12, 24, dz * 0.72), 'Deck steel', comp)
    add(f'{name} screen', Pos(cx - wx / 2 - 8, y0 + hy * 0.80, cz) * Box(14, 150, dz * 0.58), 'Magnet yoke', comp)
    add(f'{name} beacon', tube_y(cx, cz, y0 + hy, y0 + hy + 95, 28), accent, comp)


def fan_rotor_y(add, prefix, cx, cy, cz, r_outer, comp):
    """6-blade rotatable industrial cooling fan centered on (cx, cy, cz) about +Y."""
    add(f'{prefix} hub', tube_y(cx, cz, cy - 22, cy + 22, r_outer * 0.24), 'Stainless steel', comp)
    for k in range(6):
        ang = k * 60
        rad = math.radians(ang)
        bx = cx + math.cos(rad) * (r_outer * 0.58)
        bz = cz + math.sin(rad) * (r_outer * 0.58)
        add(f'{prefix} blade', Pos(bx, cy, bz) * Rot(0, -ang, 18) * Box(r_outer * 0.72, 10, r_outer * 0.24),
            'Stainless steel', comp)


def ribbed_insulator(add, name, x, z, y0, y1, r_core, r_shed, n_sheds, mat, comp):
    h = y1 - y0
    add(f'{name} core', tube_y(x, z, y0, y1, r_core), mat, comp)
    for k in range(n_sheds):
        yk = y0 + h * (k + 0.5) / n_sheds
        r_s = r_shed if k % 2 == 0 else (r_core + (r_shed - r_core) * 0.7)
        add(f'{name} shed', tube_y(x, z, yk - 10, yk + 10, r_s, r_core * 0.92), mat, comp)


# ==============================================================================
# 1. DIFFERENTIAL-PUMPED SUPERSONIC T2 GAS TARGET (SHINE / PHOENIX)
# ==============================================================================
def build_gas_target():
    m = Model('sota-gas-target', 'SOTA: Differential-pumped supersonic T2 gas target (SHINE / Phoenix archetype)')
    mod = m.module('Supersonic T2 Gas Target', 0, beamAxisYMM=AXIS_Y)
    add = make_adder(m, mod)

    # 1. Beam inlet + fast gate valve + vacuum bellows (z = -2050..-1150)
    add('inlet beam pipe', tube_z(0, AXIS_Y, -2050, -1480, 62, 52), 'Stainless steel', 'beam-inlet')
    cf_flange_z(add, 'inlet CF125 front', 0, AXIS_Y, -2040, 52, 112, 24, 'beam-inlet')
    cf_flange_z(add, 'inlet CF125 valve', 0, AXIS_Y, -1480, 52, 112, 24, 'beam-inlet')
    # Pneumatic fast isolation gate valve
    add('fast gate valve body', Pos(0, AXIS_Y, -1410) * Box(210, 260, 110), 'Stainless steel', 'beam-inlet')
    add('fast gate valve actuator', tube_y(0, -1410, AXIS_Y + 130, AXIS_Y + 410, 52), 'Coolant hardware', 'beam-inlet')
    bellows_z(add, 'inlet bellows', 0, AXIS_Y, -1340, -1150, 54, 76, 6, 'beam-inlet')
    truss_stand(add, 'inlet stand', 0, -1680, 360, 420, 0, AXIS_Y - 120, 'beam-inlet')

    # 2. 3-stage differential pumping aperture stack (z = -1150..250)
    stage_zs = [-900, -450, 0]
    for idx, sz in enumerate(stage_zs):
        # Vacuum pumping tee chamber
        add(f'diff stage {idx + 1} cross', tube_z(0, AXIS_Y, sz - 175, sz + 175, 118, 104), 'Stainless steel', 'diff-pumping')
        cf_flange_z(add, f'diff stage {idx + 1} flange L', 0, AXIS_Y, sz - 175, 104, 152, 22, 'diff-pumping')
        cf_flange_z(add, f'diff stage {idx + 1} flange R', 0, AXIS_Y, sz + 175, 104, 152, 22, 'diff-pumping')
        # Conical skimmer aperture collar inside each stage
        add(f'diff stage {idx + 1} skimmer', Pos(0, AXIS_Y, sz + 115) * ring(26 - idx * 4, 102, 42), 'Copper', 'diff-pumping')
        # Top full-range gauge + viewport
        add(f'diff stage {idx + 1} gauge', tube_y(0, sz, AXIS_Y + 118, AXIS_Y + 290, 28), 'Stainless steel', 'diff-pumping')
        add(f'diff stage {idx + 1} gauge cap', tube_y(0, sz, AXIS_Y + 290, AXIS_Y + 340, 38), 'Fiber amber', 'diff-pumping')
        # Hanging 700 L/s finned TMP below each stage
        add(f'diff stage {idx + 1} pump neck', tube_y(0, sz, AXIS_Y - 340, AXIS_Y - 115, 92, 82), 'Stainless steel', 'diff-pumping')
        cf_flange_y(add, f'diff stage {idx + 1} CF160', 0, AXIS_Y - 340, sz, 82, 128, 22, 'diff-pumping')
        add(f'diff stage {idx + 1} TMP', Pos(0, AXIS_Y - 350, sz) * Rot(90, 0, 0) * turbopump(112, 330, fins=9),
            'Pump housing', 'diff-pumping')
        # Foreline to common Roots booster manifold
        pts = [(0, AXIS_Y - 680, sz), (0, 820, sz), (420, 740, sz), (620, 620, sz)]
        add(f'diff stage {idx + 1} foreline', cable(pts, 32), 'Stainless steel', 'diff-pumping')
        # Support frame under pumping tee
        truss_stand(add, f'diff stage {idx + 1} frame', -220, sz, 220, 220, 0, AXIS_Y - 120, 'diff-pumping')

    # Twin high-throughput Roots booster blowers on lateral skid (x = 760, z = -450)
    add('roots manifold header', tube_z(620, 620, -960, 120, 68, 56), 'Stainless steel', 'diff-pumping')
    add('roots skid base', Pos(780, 40, -450) * Box(780, 80, 1280), 'Structural steel', 'diff-pumping')
    for rz in (-720, -180):
        add('roots blower casing', Pos(820, 440, rz) * along_x * Cylinder(165, 380), 'Pump housing', 'diff-pumping')
        add('roots drive motor', Pos(1090, 440, rz) * along_x * Cylinder(118, 240), 'Coolant hardware', 'diff-pumping')
        add('roots intake neck', tube_y(720, rz, 540, 620, 56), 'Stainless steel', 'diff-pumping')
    # Animatable Roots flywheel rotor on front booster (pivoted at x=625, y=440, z=-720 in CAD -> Blender (z, -x, y) = (-0.72, -0.625, 0.44))
    add('rotor_roots hub', Pos(625, 440, -720) * along_x * Cylinder(95, 28), 'Copper', 'diff-pumping')
    for k in range(4):
        ang = k * 90
        add('rotor_roots spoke', Pos(620, 440, -720) * Rot(ang, 0, 0) * Box(22, 165, 26), 'Stainless steel', 'diff-pumping')

    # 3. Supersonic Laval Nozzle & Extended Windowless T2 Gas Target Chamber (z = 250..1200)
    add('target chamber outer', tube_z(0, AXIS_Y, 260, 1140, 210, 185), 'Stainless steel', 'laval-chamber')
    # Cutaway side viewing ports (sapphire glass) revealing the supersonic Laval nozzle & gas target zone
    add('target front viewport frame', Pos(-195, AXIS_Y, 700) * along_x * bolted_ring(115, 165, 34, 142, 8, 6),
        'Stainless steel', 'laval-chamber')
    add('target front sapphire glass', Pos(-205, AXIS_Y, 700) * along_x * Cylinder(112, 16), 'Glass', 'laval-chamber')
    add('target back viewport frame', Pos(195, AXIS_Y, 700) * along_x * bolted_ring(115, 165, 34, 142, 8, 6),
        'Stainless steel', 'laval-chamber')
    cf_flange_z(add, 'target CF250 front', 0, AXIS_Y, 260, 150, 260, 30, 'laval-chamber')
    cf_flange_z(add, 'target CF250 rear', 0, AXIS_Y, 1140, 150, 260, 30, 'laval-chamber')
    # Top supersonic converging-diverging Laval nozzle plenum + copper throat
    add('laval upper plenum', tube_y(0, 700, AXIS_Y + 210, AXIS_Y + 560, 138, 115), 'Stainless steel', 'laval-chamber')
    cf_flange_y(add, 'laval top flange', 0, AXIS_Y + 560, 700, 110, 175, 24, 'laval-chamber')
    add('laval copper throat', tube_y(0, 700, AXIS_Y + 115, AXIS_Y + 230, 82, 34), 'Copper', 'laval-chamber')
    # Bottom supersonic diffuser catch cone collecting the Mach-3 T2 jet
    add('laval lower diffuser', tube_y(0, 700, AXIS_Y - 520, AXIS_Y - 125, 128, 96), 'Stainless steel', 'laval-chamber')
    add('laval diffuser collar', tube_y(0, 700, AXIS_Y - 210, AXIS_Y - 115, 92, 54), 'Copper', 'laval-chamber')
    add('target end beam dump', tube_z(0, AXIS_Y, 1140, 1340, 145, 0), 'Copper', 'laval-chamber')
    truss_stand(add, 'target main stand', 0, 700, 560, 680, 0, AXIS_Y - 520, 'laval-chamber')

    # 4. Closed-Loop T2 Gas Recirculation & 30 kW Finned Gas Heat Exchanger Skid (x = 920, z = 760)
    add('recirc skid base', Pos(960, 40, 760) * Box(940, 80, 1080), 'Structural steel', 't2-recirc')
    # Horizontal shell-and-tube finned gas heat exchanger
    add('gas HX shell', Pos(920, 780, 760) * Cylinder(185, 920), 'Coolant hardware', 't2-recirc')
    for k in range(12):
        fz = 350 + k * 74
        add('gas HX fin', Pos(920, 780, fz) * ring(185, 232, 14), 'Stainless steel', 't2-recirc')
    cf_flange_z(add, 'gas HX cap front', 920, 780, 300, 0, 228, 28, 't2-recirc')
    cf_flange_z(add, 'gas HX cap rear', 920, 780, 1220, 0, 228, 28, 't2-recirc')
    # Top dry cooling fan housing + animatable rotor_fan (CAD: x=920, y=1110, z=760)
    add('gas HX fan shroud', tube_y(920, 760, 1020, 1170, 210, 185), 'Deck steel', 't2-recirc')
    fan_rotor_y(add, 'rotor_fan', 920, 1110, 760, 175, 't2-recirc')
    # Supply & return closed-loop T2 manifolds connecting diffuser -> HX -> Laval plenum
    add('T2 diffuser return pipe', cable([(0, AXIS_Y - 520, 700), (240, 1120, 700), (680, 920, 700), (920, 780, 500)], 44),
        'Stainless steel', 't2-recirc')
    add('T2 chilled supply pipe', cable([(920, 960, 980), (740, 1650, 940), (360, AXIS_Y + 620, 820), (0, AXIS_Y + 560, 700)], 38),
        'Copper', 't2-recirc')
    add('roots to HX recycle', cable([(820, 580, -180), (920, 620, 100), (920, 780, 300)], 36),
        'Stainless steel', 't2-recirc')

    # 5. Uranium-Bed Tritium Getter & Cryogenic Cold Trap Containment Module (x = -1020, z = 450)
    cabinet(add, 'tritium glovebox', -1060, 480, 0, 680, 1760, 920, 'getter-trap', accent='Resistor green')
    for idx, uz in enumerate((260, 480, 700)):
        add(f'U-bed getter {idx + 1}', tube_y(-1060, uz, 1760, 2240, 68), 'TiT', 'getter-trap')
        cf_flange_y(add, f'U-bed flange {idx + 1}', -1060, 2240, uz, 22, 92, 18, 'getter-trap')
    add('LN2 cold trap dewar', tube_y(-1060, -180, 80, 1380, 175), 'Stainless steel', 'getter-trap')
    add('getter feed manifold', cable([(-1060, 2240, 480), (-700, 2320, 560), (-140, AXIS_Y + 460, 700)], 22),
        'Fiber amber', 'getter-trap')

    # 6. Extended Axial Borated-PE Shield Collar & 150-deg AAD / He-3 Diagnostics (z = 1480..1860)
    shield_wall(add, 'axial back shield', 0, 1680, 0, 2750, 1620, 280, 9, 4, 'shield-diag', mat='PTFE')
    # 150-deg Associated Alpha drift tube + diamond/He-3 detector
    aad_pts = [(0, AXIS_Y, 700), (-720, AXIS_Y, -350)]
    add('AAD drift arm', cable(aad_pts, 28), 'Stainless steel', 'shield-diag')
    add('AAD detector housing', Pos(-740, AXIS_Y, -380) * Rot(0, 35, 0) * Cylinder(72, 160), 'Copper', 'shield-diag')
    add('He3 monitor tube', tube_y(-560, 1180, 1280, 2120, 42), 'Resistor green', 'shield-diag')
    add('He3 floor post', tube_y(-560, 1180, 0, 1280, 26), 'Structural steel', 'shield-diag')

    out = m.export(tolerance=0.25, angular=0.35, web=(1.6, 0.45))
    print(f'[sota-gas-target] {len(m.parts)} solids -> {out}', flush=True)


# ==============================================================================
# 2. REGENERATING LiT / FLOWING LIQUID-LITHIUM JET TARGET (MARATHON / IFMIF)
# ==============================================================================
def build_liquid_lit():
    m = Model('sota-liquid-lit', 'SOTA: Regenerating LiT / Flowing Liquid-Lithium Jet Target (Marathon / IFMIF archetype)')
    mod = m.module('Liquid-Lithium Jet Target', 0, beamAxisYMM=AXIS_Y)
    add = make_adder(m, mod)

    # 1. Beamline fast shutter + bellows + viewer (z = -1950..-680)
    add('li beam duct', tube_z(0, AXIS_Y, -1950, -1180, 68, 56), 'Stainless steel', 'beam-inlet')
    cf_flange_z(add, 'li inlet flange', 0, AXIS_Y, -1940, 56, 120, 24, 'beam-inlet')
    add('li fast shutter box', Pos(0, AXIS_Y, -1100) * Box(240, 300, 140), 'Stainless steel', 'beam-inlet')
    add('li shutter actuator', tube_y(0, -1100, AXIS_Y + 150, AXIS_Y + 460, 56), 'Transformer red', 'beam-inlet')
    bellows_z(add, 'li expansion bellows', 0, AXIS_Y, -1010, -760, 62, 86, 7, 'beam-inlet')
    # Focusing quadrupole magnet right before target
    add('final quad yoke', Pos(0, AXIS_Y, -1520) * soften(ring(115, 195, 220), 6), 'Magnet yoke', 'beam-inlet')
    for k in range(4):
        ang = 45 + 90 * k
        rad = math.radians(ang)
        add('final quad coil', Pos(math.cos(rad) * 112, AXIS_Y + math.sin(rad) * 112, -1520) * Rot(0, 0, ang) * Box(48, 84, 248),
            'Copper', 'beam-inlet')
    truss_stand(add, 'li inlet stand', 0, -1520, 380, 380, 0, AXIS_Y - 195, 'beam-inlet')

    # 2. Vacuum Target Chamber + Curved Concave Backplate + Liquid-Li Jet Nozzle + Quench Tank (z = -760..320)
    add('li chamber body', Pos(0, AXIS_Y, -220) * Box(520, 740, 820), 'Stainless steel', 'li-jet-chamber')
    # Cutaway side sight-window showing the curved stainless backplate & flowing Li curtain!
    add('li sight frame L', Pos(-268, AXIS_Y, -180) * along_x * bolted_ring(160, 215, 30, 188, 10, 6),
        'Stainless steel', 'li-jet-chamber')
    add('li sight glass L', Pos(-276, AXIS_Y, -180) * along_x * Cylinder(156, 14), 'Glass', 'li-jet-chamber')
    cf_flange_z(add, 'li chamber front CF', 0, AXIS_Y, -630, 88, 175, 28, 'li-jet-chamber')
    # Curved concave stainless backplate + rectangular high-velocity Li jet nozzle on top
    add('li nozzle manifold', Pos(0, AXIS_Y + 480, -80) * Box(300, 240, 220), 'Stainless steel', 'li-jet-chamber')
    add('li nozzle lip', Pos(0, AXIS_Y + 320, -40) * Box(240, 95, 90), 'Tungsten', 'li-jet-chamber')
    add('li curved backplate', Pos(0, AXIS_Y, 95) * Box(260, 560, 48), 'Stainless steel', 'li-jet-chamber')
    # Quench tank below target chamber catching the 15-20 m/s Li jet
    add('li quench tank', tube_y(0, -140, 560, AXIS_Y - 370, 225, 195), 'Stainless steel', 'li-jet-chamber')
    cf_flange_y(add, 'li quench flange', 0, AXIS_Y - 370, -140, 185, 275, 28, 'li-jet-chamber')
    add('li quench base', Pos(0, 280, -140) * Box(580, 560, 580), 'Structural steel', 'li-jet-chamber')

    # 3. Electromagnetic (EM) Lorentz-Force Liquid-Metal Induction Pump (x = 760, z = -340)
    # Flat stainless duct wrapped in heavy copper induction saddle coils & laminated iron yoke
    add('em pump skid', Pos(780, 40, -280) * Box(740, 80, 1060), 'Structural steel', 'em-pump')
    add('em pump duct', Pos(780, 740, -280) * Box(120, 240, 820), 'Stainless steel', 'em-pump')
    for k in range(5):
        pz = -580 + k * 150
        add('em pump yoke', Pos(780, 740, pz) * Box(360, 380, 78), 'Magnet yoke', 'em-pump')
        for sx in (-1, 1):
            add('em pump copper coil', Pos(780 + sx * 135, 740, pz) * Box(82, 310, 108), 'Copper', 'em-pump')
    add('em pump busbars', cable([(780, 940, -280), (780, 1180, -280), (1120, 1180, -280)], 22), 'Copper', 'em-pump')
    # Trace-heated stainless liquid-Li suction pipe from quench tank to EM pump
    add('li suction duct', cable([(180, 740, -140), (460, 740, -200), (780, 740, -680)], 46), 'Stainless steel', 'em-pump')

    # 4. Primary Liquid-Li-to-Oil Finned Plate Heat Exchanger & Surge Tank (x = 780, z = 820)
    add('hx skid base', Pos(780, 40, 820) * Box(880, 80, 980), 'Structural steel', 'li-hx-loop')
    add('li plate HX core', Pos(740, 880, 820) * Box(520, 760, 640), 'Coolant hardware', 'li-hx-loop')
    for k in range(10):
        hz = 540 + k * 62
        add('li HX fin plate', Pos(740, 880, hz) * Box(565, 720, 14), 'Stainless steel', 'li-hx-loop')
    # Top oil-cooler fan + animatable rotor_fan (CAD: x=740, y=1390, z=820)
    add('li HX fan shroud', tube_y(740, 820, 1260, 1460, 220, 195), 'Deck steel', 'li-hx-loop')
    fan_rotor_y(add, 'rotor_fan', 740, 1390, 820, 185, 'li-hx-loop')
    # Vertical Li expansion surge tank + pressure relief
    add('li surge tank', tube_y(1160, 820, 160, 1680, 145), 'Stainless steel', 'li-hx-loop')
    cf_flange_y(add, 'li surge flange', 1160, 1680, 820, 40, 180, 24, 'li-hx-loop')
    # Hot Li discharge from EM pump -> HX -> vertical riser -> Nozzle manifold
    add('li pump to HX', cable([(780, 740, 130), (780, 740, 480)], 46), 'Stainless steel', 'li-hx-loop')
    add('li HX riser to nozzle', cable([(740, 1260, 560), (620, 2120, 320), (320, AXIS_Y + 480, 80), (140, AXIS_Y + 480, -80)], 44),
        'Stainless steel', 'li-hx-loop')

    # 5. Online Cold-Trap Impurity Loop & Tritium / LiT Extraction Column (x = -960, z = 320)
    add('regen skid', Pos(-980, 40, 320) * Box(780, 80, 1220), 'Structural steel', 'tritium-regen')
    add('cold trap vessel', tube_y(-980, -60, 80, 1520, 165), 'Pump housing', 'tritium-regen')
    for k in range(6):
        add('cold trap cooling ring', tube_y(-980, -60, 260 + k * 190, 310 + k * 190, 198, 165), 'Coolant hardware', 'tritium-regen')
    add('tritium extraction column', tube_y(-980, 620, 80, 2280, 145), 'TiT', 'tritium-regen')
    for k in range(4):
        cf_flange_y(add, f'extraction stage {k}', -980, 520 + k * 480, 620, 145, 192, 22, 'tritium-regen')
    add('regen bypass line', cable([(-180, 920, -140), (-620, 920, -100), (-980, 1180, -60)], 28), 'Fiber amber', 'tritium-regen')
    add('regen return line', cable([(-980, 1960, 620), (-580, 1960, 440), (-140, AXIS_Y + 460, -80)], 26), 'Copper', 'tritium-regen')

    # 6. Heavy Borated-PE + Tungsten Backstop Shield & Diagnostics (z = 560..1180)
    shield_wall(add, 'tungsten inner shield', 0, 480, 560, 2650, 960, 140, 7, 3, 'shield-diag', mat='Tungsten')
    shield_wall(add, 'PE outer shield', 0, 840, 0, 2800, 1680, 300, 9, 4, 'shield-diag', mat='PTFE')
    add('diamond neutron detector', Pos(-560, AXIS_Y, 240) * Rot(0, -35, 0) * Cylinder(52, 165), 'Resistor green', 'shield-diag')
    add('diamond stand', tube_y(-560, 240, 0, AXIS_Y - 50, 24), 'Structural steel', 'shield-diag')

    out = m.export(tolerance=0.25, angular=0.35, web=(1.6, 0.45))
    print(f'[sota-liquid-lit] {len(m.parts)} solids -> {out}', flush=True)


# ==============================================================================
# 3. CW RADIO-FREQUENCY QUADRUPOLE (RFQ) ACCELERATOR (IFMIF / LIPAc / SARAF)
# ==============================================================================
def build_rfq_linac():
    m = Model('sota-rfq-linac', 'SOTA: CW Radio-Frequency Quadrupole (RFQ) Accelerator (IFMIF / LIPAc / SARAF archetype)')
    mod = m.module('CW RFQ Accelerator', 0, beamAxisYMM=AXIS_Y)
    add = make_adder(m, mod)

    # 1. Grounded Compact 100 kV ECRIS + Dual-Solenoid LEBT Injector (z = -2750..-1550)
    # No massive 300 kV HV deck needed — tiny 100 kV ceramic break!
    add('ecris plasma body', tube_z(0, AXIS_Y, -2750, -2360, 148, 120), 'Stainless steel', 'compact-lebt')
    for sz in (-2670, -2450):
        add('ecris solenoid coil', Pos(0, AXIS_Y, sz) * ring(152, 232, 115), 'Copper', 'compact-lebt')
    add('100kV ceramic break', tube_z(0, AXIS_Y, -2360, -2200, 138, 110), 'Alumina', 'compact-lebt')
    for k in range(3):
        add('100kV grading ring', Pos(0, AXIS_Y, -2320 + k * 42) * ring(138, 168, 14), 'Stainless steel', 'compact-lebt')
    add('lebt beam pipe', tube_z(0, AXIS_Y, -2200, -1520, 72, 60), 'Stainless steel', 'compact-lebt')
    for sz in (-2020, -1720):
        add('lebt focusing solenoid', Pos(0, AXIS_Y, sz) * soften(ring(86, 198, 165), 6), 'Magnet yoke', 'compact-lebt')
        add('lebt solenoid winding', Pos(0, AXIS_Y, sz) * ring(140, 185, 192), 'Copper', 'compact-lebt')
    truss_stand(add, 'lebt stand', 0, -2140, 480, 1080, 0, AXIS_Y - 220, 'compact-lebt')

    # 2. 4-Segment Bolted Copper-Clad RFQ Resonator Tank with Visible 4-Vane Modulated Electrodes (z = -1520..1880)
    seg_len = 840.0
    for s in range(4):
        z0 = -1520 + s * seg_len
        z1 = z0 + seg_len
        zc = (z0 + z1) / 2
        if s == 1:
            # Segment 2 has a large acrylic inspection cutaway on the camera side (-x) revealing the 4 copper vanes!
            add(f'rfq seg {s + 1} shell', Pos(0, AXIS_Y, zc) * (ring(260, 315, seg_len - 24) - Pos(-220, 0, 0) * Box(320, 340, seg_len - 120)),
                'Stainless steel', 'rfq-cavity')
            add('rfq cutaway window', Pos(-268, AXIS_Y, zc) * Box(16, 330, seg_len - 130), 'Glass', 'rfq-cavity')
        else:
            add(f'rfq seg {s + 1} shell', Pos(0, AXIS_Y, zc) * soften(ring(260, 315, seg_len - 24), 6), 'Stainless steel', 'rfq-cavity')
        # Heavy bolted ConFlat joint flanges between segments
        cf_flange_z(add, f'rfq flange {s}', 0, AXIS_Y, z0, 260, 378, 34, 'rfq-cavity')
        if s == 3:
            cf_flange_z(add, 'rfq flange end', 0, AXIS_Y, z1, 140, 378, 34, 'rfq-cavity')
        # Internal 4-vane copper electrodes (45, 135, 225, 315 deg) with axial RFQ modulation ripples!
        for k in range(4):
            ang = 45 + 90 * k
            rad = math.radians(ang)
            vx = math.cos(rad) * 145
            vy = AXIS_Y + math.sin(rad) * 145
            add(f'rfq seg {s + 1} vane {k}', Pos(vx, vy, zc) * Rot(0, 0, ang) * Box(185, 58, seg_len - 36), 'Copper', 'rfq-cavity')
            # Modulated vane tips along the bore (visible in the cutaway window!)
            if s == 1:
                for m_idx in range(8):
                    mz = z0 + 90 + m_idx * 94
                    r_tip = 48 + (10 if (m_idx + k) % 2 == 0 else -6)
                    tx = math.cos(rad) * r_tip
                    ty = AXIS_Y + math.sin(rad) * r_tip
                    add(f'rfq vane tip {k}_{m_idx}', Pos(tx, ty, mz) * Rot(0, 0, ang) * Box(42, 28, 68), 'TiT', 'rfq-cavity')

    # 3. Motorized Slug Tuners + Twin MW-Class RF Power Couplers & Ceramic Windows
    for idx in range(8):
        tz = -1320 + idx * 425
        # Alternating top & upper-side slug tuners
        add(f'slug tuner collar {idx}', tube_y(0, tz, AXIS_Y + 310, AXIS_Y + 460, 48, 36), 'Stainless steel', 'rf-couplers')
        add(f'actuator_tuner drive {idx}', tube_y(0, tz, AXIS_Y + 460, AXIS_Y + 610, 38), 'Coolant hardware', 'rf-couplers')
        add(f'actuator_tuner cap {idx}', tube_y(0, tz, AXIS_Y + 610, AXIS_Y + 645, 44), 'Fiber amber', 'rf-couplers')

    # Twin heavy rectangular WR-class RF waveguide power couplers feeding segments 2 & 3 from the rear (+x)
    for idx, cz in enumerate((-260, 820)):
        add(f'rf coupler port {idx}', tube_x(310, 620, AXIS_Y, cz, 98, 82), 'Copper', 'rf-couplers')
        add(f'rf ceramic window {idx}', tube_x(520, 610, AXIS_Y, cz, 125, 86), 'Alumina', 'rf-couplers')
        add(f'rf waveguide run {idx}', Pos(960, AXIS_Y, cz) * Box(740, 210, 120), 'Copper', 'rf-couplers')
        add(f'rf waveguide elbow {idx}', Pos(1340, AXIS_Y - 380, cz) * Box(160, 960, 120), 'Copper', 'rf-couplers')
        add(f'rf circulator {idx}', Pos(1340, 1180, cz) * Cylinder(165, 220), 'Magnet yoke', 'rf-couplers')

    # 4. Twin Louvered MW-Class Solid-State RF Amplifier Cabinets (x = 1480)
    for idx, cz in enumerate((-260, 820)):
        cabinet(add, f'RF amplifier rack {idx + 1}', 1580, cz, 0, 740, 2150, 780, 'rf-amplifiers', accent='Transformer red')

    # 5. Dense Copper Thermal-Tuning Water Manifolds + 4x Underside Cryo/TMP Vacuum Ports
    for sx in (-1, 1):
        add('water supply header', tube_z(sx * 390, AXIS_Y - 260, -1480, 1840, 36, 26), 'Copper', 'cooling-vac')
        add('water return header', tube_z(sx * 390, AXIS_Y + 260, -1480, 1840, 36, 26), 'Coolant hardware', 'cooling-vac')
        for idx in range(7):
            mz = -1320 + idx * 510
            add('water jumper', tube_y(sx * 365, mz, AXIS_Y - 260, AXIS_Y + 260, 16), 'Copper', 'cooling-vac')
    for idx, pz in enumerate((-1100, -260, 580, 1420)):
        add(f'rfq vac neck {idx}', tube_y(0, pz, AXIS_Y - 540, AXIS_Y - 310, 96, 84), 'Stainless steel', 'cooling-vac')
        cf_flange_y(add, f'rfq vac CF {idx}', 0, AXIS_Y - 540, pz, 84, 132, 22, 'cooling-vac')
        add(f'rfq TMP {idx}', Pos(0, AXIS_Y - 550, pz) * Rot(90, 0, 0) * turbopump(112, 340, fins=9), 'Pump housing', 'cooling-vac')

    # 6. Laser-Aligned Steel Girder Truss Stand + MEBT Exit Quadrupole Doublet (z = 1880..2720)
    add('rfq girder beam L', Pos(-320, 960, 180) * Box(120, 160, 3680), 'Deck steel', 'mebt-girder')
    add('rfq girder beam R', Pos(320, 960, 180) * Box(120, 160, 3680), 'Deck steel', 'mebt-girder')
    for gz in (-1380, -340, 700, 1740):
        truss_stand(add, f'rfq main leg {gz}', 0, gz, 780, 260, 0, 960, 'mebt-girder')
        add(f'rfq cradle {gz}', Pos(0, AXIS_Y - 340, gz) * Box(740, 70, 150), 'Deck steel', 'mebt-girder')
        for sx in (-1, 1):
            add(f'rfq riser {gz}', Pos(sx * 310, (960 + AXIS_Y - 340) / 2, gz) * Box(75, AXIS_Y - 1300, 95),
                'Structural steel', 'mebt-girder')
    # Exit MEBT beam pipe + quadrupole doublet
    add('mebt exit pipe', tube_z(0, AXIS_Y, 1880, 2720, 68, 56), 'Stainless steel', 'mebt-girder')
    cf_flange_z(add, 'mebt exit CF', 0, AXIS_Y, 2710, 56, 120, 24, 'mebt-girder')
    for qz in (2160, 2480):
        add(f'mebt quad {qz}', Pos(0, AXIS_Y, qz) * soften(ring(105, 175, 185), 6), 'Magnet yoke', 'mebt-girder')
        for k in range(4):
            ang = 45 + 90 * k
            rad = math.radians(ang)
            add(f'mebt quad coil {qz}', Pos(math.cos(rad) * 102, AXIS_Y + math.sin(rad) * 102, qz) * Rot(0, 0, ang) * Box(44, 76, 210),
                'Copper', 'mebt-girder')
    truss_stand(add, 'mebt exit stand', 0, 2320, 420, 540, 0, AXIS_Y - 175, 'mebt-girder')

    out = m.export(tolerance=0.28, angular=0.38, web=(1.9, 0.50))
    print(f'[sota-rfq-linac] {len(m.parts)} solids -> {out}', flush=True)


# ==============================================================================
# 4. SOLID-STATE SiC/GaN RESONANT HVPS + PRESSURIZED SF6/C4F7N TANK
# ==============================================================================
def build_sic_hvps():
    m = Model('sota-sic-hvps', 'SOTA: Solid-State SiC/GaN Resonant HVPS + Pressurized SF6/C4F7N Tank')
    mod = m.module('SiC Resonant HVPS + SF6 Tank', 0, beamAxisYMM=AXIS_Y)
    add = make_adder(m, mod)

    # 1. ASME Domed Cylindrical SF6/C4F7N Pressure Vessel with Wide Acrylic Cutaway Window (z = -1850..1250)
    # Cylindrical main pressure barrel (R = 860 mm) with camera-side (-x) cutaway exposing internal HV terminal!
    barrel = Pos(0, AXIS_Y, -300) * (ring(820, 865, 2500) - Pos(-640, 120, 0) * Box(620, 1080, 1960))
    add('sf6 barrel shell', barrel, 'Magnet yoke', 'pressure-vessel')
    add('sf6 acrylic cutaway', Pos(-825, AXIS_Y + 80, -300) * Box(22, 980, 1900), 'Glass', 'pressure-vessel')
    # Rear hemispherical bolted ASME pressure dome + front 24-bolt end flange
    add('sf6 rear dome', Pos(0, AXIS_Y, -1550) * Sphere(865) & Pos(0, AXIS_Y, -1985) * Box(1800, 1800, 870),
        'Magnet yoke', 'pressure-vessel')
    add('sf6 rear flange', Pos(0, AXIS_Y, -1550) * bolted_ring(820, 960, 62, 905, 16, 12), 'Stainless steel', 'pressure-vessel')
    add('sf6 front bulkhead', Pos(0, AXIS_Y, 950) * bolted_ring(145, 960, 62, 905, 16, 12), 'Stainless steel', 'pressure-vessel')
    # Top ASME pressure-relief safety stack + Bourdon pressure gauge + lifting lugs
    add('sf6 relief stack', tube_y(0, -300, AXIS_Y + 860, AXIS_Y + 1140, 62), 'Stainless steel', 'pressure-vessel')
    add('sf6 relief valve', Pos(0, AXIS_Y + 1150, -300) * Cylinder(95, 75), 'Transformer red', 'pressure-vessel')
    add('sf6 pressure gauge', Pos(-160, AXIS_Y + 960, 220) * along_x * Cylinder(68, 36), 'Fiber amber', 'pressure-vessel')
    for lz in (-1120, 520):
        add(f'sf6 saddle {lz}', Pos(0, AXIS_Y - 820, lz) * Box(1420, 320, 180), 'Deck steel', 'pressure-vessel')

    # 2. Internal Compact +300 kV Terminal, Nested Grading Hoops, HF Multiplier & Coaxial Accelerating Column
    # Smooth polished stainless +300 kV HV terminal dome inside the tank (z = -1250..-420)
    add('internal HV dome shell', tube_z(0, AXIS_Y, -1120, -480, 440, 410), 'Stainless steel', 'internal-hv')
    add('internal HV rear cap', Pos(0, AXIS_Y, -1120) * Sphere(440) & Pos(0, AXIS_Y, -1340) * Box(900, 900, 440),
        'Stainless steel', 'internal-hv')
    add('internal HV front torus', Pos(0, AXIS_Y, -480) * Torus(380, 68), 'Stainless steel', 'internal-hv')
    # Compact permanent-magnet ECRIS tucked right inside the +300 kV terminal
    add('internal ECRIS core', tube_z(0, AXIS_Y, -1020, -560, 145, 110), 'Copper', 'internal-hv')
    # Pressurized coaxial accelerating column + 12 nested stainless equipotential grading hoops (z = -460..920)
    add('coax accel ceramic', tube_z(0, AXIS_Y, -440, 920, 138, 102), 'Alumina', 'internal-hv')
    for k in range(12):
        gz = -380 + k * 112
        add(f'grading hoop {k}', Pos(0, AXIS_Y, gz) * Torus(245, 22), 'Stainless steel', 'internal-hv')
        add(f'column Ti ring {k}', Pos(0, AXIS_Y, gz) * ring(138, 162, 16), 'TiT', 'internal-hv')
    # Planar high-frequency ferrite transformer + compact low-capacitance diode multiplier inside tank bottom
    for k in range(6):
        mz = -1040 + k * 155
        add(f'hf multiplier disc {k}', Pos(0, AXIS_Y - 560, mz) * ring(42, 118, 22), 'Resistor green', 'internal-hv')
    add('hf core rod', tube_z(0, AXIS_Y - 560, -1100, -180, 42), 'Copper', 'internal-hv')
    # Support ceramic insulator legs holding the +300 kV terminal off the tank wall
    for sx in (-1, 1):
        ribbed_insulator(add, f'tank standoff {sx}', sx * 320, -820, AXIS_Y - 820, AXIS_Y - 380, 34, 58, 7, 'Alumina', 'internal-hv')

    # 3. 100 kHz SiC MOSFET Resonant Inverter Rack (x = 1480, z = -720)
    cabinet(add, 'SiC resonant rack', 1480, -720, 80, 760, 2120, 840, 'sic-inverter', accent='Fiber amber')
    # Exposed copper planar busbar bridge + ceramic HV feedthrough into tank rear
    add('SiC HV feedthrough', tube_x(760, 1120, AXIS_Y - 520, -720, 74), 'Alumina', 'sic-inverter')
    for k in range(4):
        add(f'SiC feedthrough shed {k}', Pos(840 + k * 65, AXIS_Y - 520, -720) * along_x * ring(74, 112, 16), 'Alumina', 'sic-inverter')
    add('SiC busbar tube', tube_x(1120, 1480, AXIS_Y - 520, -720, 46), 'Copper', 'sic-inverter')
    # Top inverter cooling fan (animatable rotor_fan, CAD: x=1480, y=2270, z=-720)
    add('SiC fan shroud', tube_y(1480, -720, 2200, 2340, 220, 195), 'Deck steel', 'sic-inverter')
    fan_rotor_y(add, 'rotor_fan', 1480, 2270, -720, 185, 'sic-inverter')

    # 4. SF6 / C4F7N Eco-Gas Recovery & Pressure Regulation Cart (x = 1480, z = 480)
    add('gas cart chassis', Pos(1480, 180, 480) * Box(780, 90, 960), 'Deck steel', 'gas-cart')
    for sx in (-1, 1):
        for sz in (-1, 1):
            add('gas cart wheel', Pos(1480 + sx * 310, 90, 480 + sz * 380) * along_x * Cylinder(90, 56), 'Structural steel', 'gas-cart')
    for idx, bz in enumerate((260, 680)):
        add(f'eco gas bottle {idx + 1}', tube_y(1480, bz, 225, 1660, 155), 'Resistor green', 'gas-cart')
        add(f'eco gas dome {idx + 1}', Pos(1480, 1660, bz) * Sphere(155), 'Resistor green', 'gas-cart')
        add(f'eco gas valve {idx + 1}', tube_y(1480, bz, 1805, 1920, 32), 'TiT', 'gas-cart')
    add('gas compressor', Pos(1240, 520, 480) * Box(260, 380, 360), 'Pump housing', 'gas-cart')
    add('gas transfer hose', cable([(1480, 1900, 480), (1120, 1980, 480), (760, AXIS_Y - 220, 360)], 24),
        'Fiber amber', 'gas-cart')

    # 5. Grounded Compact Exit Beamline + Quadrupole Doublet + Target Flange (z = 980..2250)
    add('compact exit duct', tube_z(0, AXIS_Y, 980, 2220, 68, 56), 'Stainless steel', 'compact-beamline')
    cf_flange_z(add, 'exit target CF', 0, AXIS_Y, 2220, 56, 132, 26, 'compact-beamline')
    for qz in (1320, 1680):
        add(f'compact quad {qz}', Pos(0, AXIS_Y, qz) * soften(ring(102, 172, 175), 6), 'Magnet yoke', 'compact-beamline')
        for k in range(4):
            ang = 45 + 90 * k
            rad = math.radians(ang)
            add(f'compact quad coil {qz}', Pos(math.cos(rad) * 100, AXIS_Y + math.sin(rad) * 100, qz) * Rot(0, 0, ang) * Box(42, 74, 200),
                'Copper', 'compact-beamline')
    add('exit TMP', Pos(0, AXIS_Y - 120, 1960) * Rot(90, 0, 0) * turbopump(95, 290, fins=8), 'Pump housing', 'compact-beamline')
    truss_stand(add, 'exit beam stand', 0, 1520, 440, 740, 80, AXIS_Y - 175, 'compact-beamline')

    # 6. Unified Seismic Steel Baseframe (illustrating 5x footprint compression vs open-air hall)
    add('seismic baseframe', Pos(420, 40, 0) * Box(2860, 80, 4450), 'Structural steel', 'support-skid')
    for lz in (-1120, 520):
        truss_stand(add, f'tank cradle leg {lz}', 0, lz, 1360, 220, 80, AXIS_Y - 960, 'support-skid')

    out = m.export(tolerance=0.28, angular=0.38, web=(1.9, 0.50))
    print(f'[sota-sic-hvps] {len(m.parts)} solids -> {out}', flush=True)


# ==============================================================================
# 5. ALL-PERMANENT-MAGNET HALBACH ECRIS & QUADRUPOLES (ZERO-POWER MAGNETICS)
# ==============================================================================
def build_halbach_pm():
    m = Model('sota-halbach-pm', 'SOTA: All-Permanent-Magnet Halbach ECRIS & Quadrupoles (Zero-Power Floating Magnetics)')
    mod = m.module('All-PM Halbach Injector & LEBT', 0, beamAxisYMM=AXIS_Y)
    add = make_adder(m, mod)

    # 1. Downsized Single 8 kVA Isolation Transformer & Compact Mini-Deck (z = -2450..-1550)
    # 75% smaller than IPR's 3x 30 kVA oil transformers!
    add('mini 8kVA iso tank', tube_y(-1150, -1820, 60, 960, 240), 'Transformer red', 'mini-hv-feed')
    for k in range(8):
        ang = k * 45
        rad = math.radians(ang)
        add(f'mini iso fin {k}', Pos(-1150 + math.cos(rad) * 265, 510, -1820 + math.sin(rad) * 265) * Rot(0, -ang, 0) * Box(75, 760, 16),
            'Transformer red', 'mini-hv-feed')
    ribbed_insulator(add, 'mini iso bushing', -1150, -1820, 960, 1520, 48, 86, 8, 'Porcelain', 'mini-hv-feed')
    add('mini iso conduit', cable([(-1150, 1520, -1820), (-820, 1620, -1820), (-420, 1280, -1820)], 28),
        'Stainless steel', 'mini-hv-feed')
    # Compact floating mini-deck on 4 porcelain insulators (instead of giant 3.8 m cage!)
    add('mini deck plate', Pos(-120, 920, -1520) * Box(1160, 56, 1420), 'Deck steel', 'mini-hv-feed')
    for sx in (-1, 1):
        for sz in (-1, 1):
            ribbed_insulator(add, f'mini deck ins {sx}_{sz}', -120 + sx * 480, -1520 + sz * 600, 40, 892, 46, 82, 9,
                             'Porcelain', 'mini-hv-feed')

    # 2. 12-Wedge Segmented SmCo5/NdFeB Halbach ECRIS Array (z = -1820..-1160)
    add('ecris plasma tube', tube_z(0, AXIS_Y, -1880, -1100, 96, 80), 'Copper', 'halbach-ecris')
    # 3 axial rings x 12 trapezoidal permanent-magnet wedges (alternating nickel & gold-anodized polarity blocks!)
    for ring_idx, rz in enumerate((-1700, -1480, -1260)):
        for w in range(12):
            ang = w * 30
            rad = math.radians(ang)
            wx = math.cos(rad) * 165
            wy = AXIS_Y + math.sin(rad) * 165
            mat = 'TiT' if w % 2 == 0 else 'Stainless steel'
            add(f'halbach wedge r{ring_idx}_w{w}', Pos(wx, wy, rz) * Rot(0, 0, ang) * Box(92, 68, 178), mat, 'halbach-ecris')
        # Outer stainless compression band + brass alignment pins
        add(f'halbach clamp ring {ring_idx}', Pos(0, AXIS_Y, rz) * ring(212, 232, 162), 'Deck steel', 'halbach-ecris')
    truss_stand(add, 'ecris deck stand', 0, -1480, 460, 620, 948, AXIS_Y - 235, 'halbach-ecris')

    # 3. Twin Concentric Rotatable Mechanical Halbach Field-Trim Rings + Worm-Gear Micro-Adjusters
    # Animatable rotor_halbach_trim centered at (0, AXIS_Y, -1480) about +Z (beam axis)!
    for tz in (-1590, -1370):
        add(f'rotor_halbach_trim outer {tz}', Pos(0, AXIS_Y, tz) * ring(238, 286, 48), 'Coolant hardware', 'trim-rings')
        for k in range(8):
            ang = k * 45
            rad = math.radians(ang)
            add(f'rotor_halbach_trim lug {tz}_{k}', Pos(math.cos(rad) * 296, AXIS_Y + math.sin(rad) * 296, tz) * Rot(0, 0, ang) * Box(36, 28, 36),
                'Fiber amber', 'trim-rings')
    add('worm gear servo', Pos(290, AXIS_Y - 190, -1480) * Box(95, 115, 290), 'Pump housing', 'trim-rings')

    # 4. Compact Solid-State 2.45 GHz Microwave Launcher + WR340 Waveguide (z = -2250..-1880)
    add('solid state MW gen', Pos(0, AXIS_Y, -2140) * Box(240, 220, 260), 'Cabinet slate', 'mw-launcher')
    add('WR340 waveguide', Pos(0, AXIS_Y, -1950) * Box(115, 65, 220), 'Copper', 'mw-launcher')
    for k in range(3):
        add(f'MW stub tuner {k}', tube_y(0, -2000 + k * 45, AXIS_Y + 32, AXIS_Y + 135, 14), 'TiT', 'mw-launcher')
    add('MW quartz window', Pos(0, AXIS_Y, -1870) * ring(0, 68, 18), 'Glass', 'mw-launcher')

    # 5. All-Permanent-Magnet 90-deg Mass Analyzer & D2+/D3+ Dump (z = -1100..50)
    add('pm dipole chamber', tube_z(0, AXIS_Y, -1100, 120, 74, 62), 'Stainless steel', 'pm-analyzer')
    # Compact permanent-magnet dipole yoke + gold-anodized NdFeB pole blocks (zero power cables!)
    add('pm dipole C-yoke top', Pos(0, AXIS_Y + 185, -480) * Box(380, 95, 560), 'Magnet yoke', 'pm-analyzer')
    add('pm dipole C-yoke bot', Pos(0, AXIS_Y - 185, -480) * Box(380, 95, 560), 'Magnet yoke', 'pm-analyzer')
    add('pm dipole C-yoke back', Pos(210, AXIS_Y, -480) * Box(110, 465, 560), 'Magnet yoke', 'pm-analyzer')
    for sy in (-1, 1):
        add(f'pm dipole NdFeB block {sy}', Pos(0, AXIS_Y + sy * 108, -480) * Box(260, 58, 440), 'TiT', 'pm-analyzer')
    # Side D2+/D3+ Faraday dump port
    add('molecular dump port', Pos(-160, AXIS_Y, -340) * Rot(0, -32, 0) * Cylinder(56, 220), 'Copper', 'pm-analyzer')
    truss_stand(add, 'pm dipole stand', 0, -480, 480, 560, 0, AXIS_Y - 235, 'pm-analyzer')

    # 6. 16-Segment All-Permanent-Magnet Halbach LEBT Quadrupole Triplet on Flexure Stages (z = 120..1950)
    add('lebt pm beamline', tube_z(0, AXIS_Y, 120, 1980, 62, 52), 'Stainless steel', 'halbach-quads')
    cf_flange_z(add, 'lebt pm exit CF', 0, AXIS_Y, 1970, 52, 118, 24, 'halbach-quads')
    for q_idx, qz in enumerate((460, 1020, 1580)):
        # 16 trapezoidal SmCo5/NdFeB Halbach wedges arranged in a crisp zero-power quadrupole ring!
        for w in range(16):
            ang = w * 22.5
            rad = math.radians(ang)
            wx = math.cos(rad) * 128
            wy = AXIS_Y + math.sin(rad) * 128
            mat = 'TiT' if (w // 2) % 2 == 0 else 'Stainless steel'
            add(f'pm quad {q_idx} wedge {w}', Pos(wx, wy, qz) * Rot(0, 0, ang) * Box(68, 36, 195), mat, 'halbach-quads')
        add(f'pm quad {q_idx} housing', Pos(0, AXIS_Y, qz) * soften(ring(162, 186, 205), 5), 'Coolant hardware', 'halbach-quads')
        # Precision kinematic flexure mounting stage
        add(f'pm quad {q_idx} flexure', Pos(0, AXIS_Y - 210, qz) * Box(340, 48, 220), 'Deck steel', 'halbach-quads')
        truss_stand(add, f'pm quad {q_idx} stand', 0, qz, 340, 220, 0, AXIS_Y - 234, 'halbach-quads')

    out = m.export(tolerance=0.25, angular=0.35, web=(1.6, 0.45))
    print(f'[sota-halbach-pm] {len(m.parts)} solids -> {out}', flush=True)


# ==============================================================================
# 6. SPIN-POLARIZED DEUTERON BEAM + 4 K HYPERPOLARIZED TRITIUM TARGET (2026 SOTA)
# ==============================================================================
def build_spin_polarized():
    m = Model('sota-spin-polarized', 'SOTA: Spin-Polarized D+ Beam + 4 K Cryogenic Hyperpolarized Tritium Target (2026 SOTA)')
    mod = m.module('Spin-Polarized Beam-Target System', 0, beamAxisYMM=AXIS_Y)
    add = make_adder(m, mod)

    # 1. Atomic-Beam Polarized Source (ABS) RF Dissociator & 80 K Cryo Nozzle (z = -2750..-1920)
    add('abs chamber', tube_z(0, AXIS_Y, -2680, -1960, 165, 145), 'Stainless steel', 'abs-dissociator')
    cf_flange_z(add, 'abs front flange', 0, AXIS_Y, -2680, 40, 205, 26, 'abs-dissociator')
    add('rf dissociator tube', tube_z(0, AXIS_Y, -2620, -2220, 62, 50), 'Glass', 'abs-dissociator')
    for k in range(5):
        add(f'rf dissociator coil {k}', Pos(0, AXIS_Y, -2540 + k * 52) * Torus(74, 9), 'Copper', 'abs-dissociator')
    add('80K cryo nozzle head', tube_y(0, -2140, AXIS_Y + 145, AXIS_Y + 460, 68), 'Coolant hardware', 'abs-dissociator')
    add('abs TMP', Pos(0, AXIS_Y - 170, -2320) * Rot(90, 0, 0) * turbopump(105, 310, fins=8), 'Pump housing', 'abs-dissociator')
    truss_stand(add, 'abs stand', 0, -2320, 420, 560, 0, AXIS_Y - 520, 'abs-dissociator')

    # 2. Twin 6-Pole Stern-Gerlach Permanent-Magnet Sextupole Arrays (z = -1960..-820)
    add('sextupole vac chamber', tube_z(0, AXIS_Y, -1960, -820, 155, 138), 'Stainless steel', 'sextupoles')
    for s_idx, sz in enumerate((-1660, -1120)):
        add(f'sextupole outer ring {s_idx}', Pos(0, AXIS_Y, sz) * soften(ring(165, 215, 340), 6), 'Magnet yoke', 'sextupoles')
        # 6 radial Stern-Gerlach permanent-magnet pole shoes around the atomic beam!
        for k in range(6):
            ang = k * 60
            rad = math.radians(ang)
            add(f'sextupole pole {s_idx}_{k}', Pos(math.cos(rad) * 110, AXIS_Y + math.sin(rad) * 110, sz) * Rot(0, 0, ang) * Box(95, 42, 310),
                'TiT' if k % 2 == 0 else 'Copper', 'sextupoles')
    add('sextupole TMP', Pos(0, AXIS_Y - 165, -1390) * Rot(90, 0, 0) * turbopump(105, 310, fins=8), 'Pump housing', 'sextupoles')
    truss_stand(add, 'sextupole stand', 0, -1390, 460, 820, 0, AXIS_Y - 520, 'sextupoles')

    # 3. WFT / MFT / SFT Copper RF Hyperfine Transition Cavities (z = -820..-40)
    add('rft beam duct', tube_z(0, AXIS_Y, -820, -40, 68, 56), 'Stainless steel', 'rf-transitions')
    for idx, (rz, label) in enumerate(((-660, 'WFT'), (-430, 'MFT'), (-200, 'SFT'))):
        add(f'{label} copper RF cavity', Pos(0, AXIS_Y, rz) * Box(210, 210, 155), 'Copper', 'rf-transitions')
        add(f'{label} tuning stub', tube_y(0, rz, AXIS_Y + 105, AXIS_Y + 235, 22), 'TiT', 'rf-transitions')
        add(f'{label} bias coil', Pos(0, AXIS_Y, rz) * ring(122, 152, 115), 'Fiber amber', 'rf-transitions')
    truss_stand(add, 'rft stand', 0, -430, 380, 620, 0, AXIS_Y - 160, 'rf-transitions')

    # 4. Ionizer Solenoid + E x B Wien Spin-Rotator + Holding-Field Beamline Guide (z = -40..1360)
    add('ionizer chamber', tube_z(0, AXIS_Y, -40, 480, 125, 108), 'Stainless steel', 'ionizer-wien')
    add('ionizer solenoid', Pos(0, AXIS_Y, 220) * soften(ring(135, 215, 380), 6), 'Copper', 'ionizer-wien')
    # Crossed E x B Wien filter to precess nuclear spin vector into the exact desired angle
    add('wien filter box', Pos(0, AXIS_Y, 760) * Box(320, 320, 340), 'Magnet yoke', 'ionizer-wien')
    for sx in (-1, 1):
        add(f'wien HV electrode {sx}', Pos(sx * 95, AXIS_Y, 760) * Box(28, 175, 260), 'Stainless steel', 'ionizer-wien')
    add('holding field duct', tube_z(0, AXIS_Y, 930, 1380, 66, 54), 'Stainless steel', 'ionizer-wien')
    for hz in (1040, 1220):
        add(f'holding coil {hz}', Pos(0, AXIS_Y, hz) * ring(82, 128, 65), 'Copper', 'ionizer-wien')
    truss_stand(add, 'ionizer stand', 0, 520, 460, 880, 0, AXIS_Y - 220, 'ionizer-wien')

    # 5. 4 K Cryogenic Hyperpolarized Tritium Target Cryostat + Pulse-Tube Cold Head (z = 1380..2260)
    # Multi-layer stainless LHe vacuum cryostat with cutaway viewing window revealing the frozen/gas polarized cell!
    cryo_z = 1820.0
    cryo_shell = Pos(0, AXIS_Y, cryo_z) * along_y * (ring(310, 345, 760) - Pos(-220, 0, 0) * Box(360, 440, 440))
    add('cryostat outer vacuum jacket', cryo_shell, 'Stainless steel', 'cryo-target')
    add('cryostat optical window', Pos(-325, AXIS_Y, cryo_z) * along_x * Cylinder(165, 16), 'Glass', 'cryo-target')
    cf_flange_y(add, 'cryostat top flange', 0, AXIS_Y + 380, cryo_z, 190, 395, 32, 'cryo-target')
    cf_flange_y(add, 'cryostat bot flange', 0, AXIS_Y - 380, cryo_z, 0, 395, 32, 'cryo-target')
    # 4 K polarized tritium target cell + copper thermal anchor + NMR polarization coil right at center
    add('4K polarized target cell', Pos(0, AXIS_Y, cryo_z) * Cylinder(82, 145), 'TiT', 'cryo-target')
    add('NMR pickup coil', Pos(0, AXIS_Y, cryo_z) * Torus(108, 11), 'Fiber amber', 'cryo-target')
    # Top 4 K pulse-tube cryocooler cold head + cooling radiator fins + animatable rotary valve head (rotor_cryo)
    add('cryocooler turret', tube_y(0, cryo_z, AXIS_Y + 395, AXIS_Y + 960, 132), 'Coolant hardware', 'cryo-target')
    for k in range(7):
        add(f'cryocooler fin {k}', tube_y(0, cryo_z, AXIS_Y + 520 + k * 52, AXIS_Y + 542 + k * 52, 185, 132),
            'Stainless steel', 'cryo-target')
    # Animatable rotary valve indicator cap on top of pulse-tube head (CAD: 0, AXIS_Y + 1020, cryo_z)
    fan_rotor_y(add, 'rotor_cryo', 0, AXIS_Y + 1015, cryo_z, 118, 'cryo-target')
    truss_stand(add, 'cryostat pedestal', 0, cryo_z, 760, 760, 0, AXIS_Y - 396, 'cryo-target')

    # 6. Superconducting Helmholtz Holding-Field Coils + Anisotropic Neutron Detector Ring (0 deg vs 90 deg)
    for sz in (-1, 1):
        add(f'SC Helmholtz coil {sz}', Pos(0, AXIS_Y, cryo_z + sz * 185) * soften(ring(165, 255, 76), 6), 'Copper', 'helmholtz-diag')
        add(f'SC Helmholtz former {sz}', Pos(0, AXIS_Y, cryo_z + sz * 185) * ring(150, 168, 86), 'TiT', 'helmholtz-diag')
    # Anisotropic neutron detector array measuring sin^2(theta) enhancement (90-deg equatorial vs 0-deg polar!)
    add('detector mounting ring', Pos(0, AXIS_Y, cryo_z) * along_y * Torus(720, 22), 'Deck steel', 'helmholtz-diag')
    for ang_deg in (0, 45, 90, 135, 180, 225, 270, 315):
        if ang_deg == 180:
            continue  # Leave beamline entrance clear
        rad = math.radians(ang_deg)
        dx = math.sin(rad) * 720
        dz = cryo_z + math.cos(rad) * 720
        mat = 'Resistor green' if ang_deg in (90, 270) else 'Fiber amber'
        add(f'neutron detector {ang_deg}deg', Pos(dx, AXIS_Y, dz) * Rot(0, ang_deg, 0) * Cylinder(52, 145), mat, 'helmholtz-diag')
    for sx in (-1, 1):
        add(f'det ring leg {sx}', tube_y(sx * 720, cryo_z, 0, AXIS_Y, 28), 'Structural steel', 'helmholtz-diag')

    out = m.export(tolerance=0.25, angular=0.35, web=(1.6, 0.45))
    print(f'[sota-spin-polarized] {len(m.parts)} solids -> {out}', flush=True)


BUILDERS = {
    'gas-target': build_gas_target,
    'liquid-lit': build_liquid_lit,
    'rfq-linac': build_rfq_linac,
    'sic-hvps': build_sic_hvps,
    'halbach-pm': build_halbach_pm,
    'spin-polarized': build_spin_polarized,
}


if __name__ == '__main__':
    targets = sys.argv[1:] if len(sys.argv) > 1 else list(BUILDERS.keys())
    for key in targets:
        if key not in BUILDERS:
            raise SystemExit(f'Unknown SOTA target: {key}. Choose from: {", ".join(BUILDERS)}')
        BUILDERS[key]()
