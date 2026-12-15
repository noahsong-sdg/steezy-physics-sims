"""Studio Cycles Metal-GPU hero renders (1600x900 AgX High Contrast) for all 6 SOTA
beam-driven fusion architectures, matching the visual quality bar of render/hero_beam.py.

Writes web-assets/renders/sota-<id>.png (then convert to .webp with cwebp/PIL).

Run:
  /Applications/Blender.app/Contents/MacOS/Blender --background --factory-startup --python render/hero_sota.py -- [--samples 96] [gas-target ...]
"""
import math
import random
import sys
from pathlib import Path

import bpy
from mathutils import Matrix, Vector

sys.path.insert(0, str(Path(__file__).resolve().parent))
import look  # noqa: E402
from hero_beam import IPR_FRAME, add_area_light, add_reflective_floor  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
OUT_DIR = ROOT / 'web-assets' / 'renders'
AXIS_Z = 1.850
ALL_SOTA_IDS = ('gas-target', 'liquid-lit', 'rfq-linac', 'sic-hvps', 'halbach-pm', 'spin-polarized')


def add_studio_rig(target, span=4.0, warm_pos=(-4.8, 4.2, 2.2), rim_pos=(5.2, -3.2, 3.6)):
    tx, ty, tz = target
    add_area_light('Overhead Key', (tx + 1.8, ty + 2.8, tz + 7.2), target, 4200, (1.0, 0.94, 0.86), span * 2.0, span * 0.9)
    add_area_light('Cool Cyan Rim', (tx - 2.4, ty - 6.8, tz + 4.4), target, 3600, (0.58, 0.84, 1.0), span * 2.4, span * 0.9)
    add_area_light('Warm Side Kicker', warm_pos, target, 1400, (1.0, 0.74, 0.48), 3.6, 2.6)
    add_area_light('Detail Rim Accent', rim_pos, target, 1500, (0.62, 0.88, 1.0), 3.0, 2.4)


def add_beam(x0, x1, y=0.0, z=AXIS_Z, core_color=(0.30, 0.88, 1.0), halo_color=(0.08, 0.56, 1.0), r_core=0.014, r_halo=0.036):
    c_mat, _ = look.emissive('BeamCore', core_color, 20.0)
    h_mat, _ = look.emissive('BeamHalo', halo_color, 4.0)
    pts = [(x0 + (x1 - x0) * i / 14, y, z) for i in range(15)]
    look.tube_curve('Beam core', pts, r_core, c_mat)
    look.tube_curve('Beam halo', pts, r_halo, h_mat)


def add_neutrons(origin, count=16, r0=0.10, r1=0.68, aniso_sin2=False):
    n_mat, _ = look.emissive('NeutronRay', (0.76, 0.94, 1.0), 10.0)
    ox, oy, oz = origin
    for k in range(count):
        if aniso_sin2:
            # Equatorial sin^2(theta) donut perpendicular to beam axis X!
            phi = math.tau * k / count + 0.15
            dx = random.uniform(-0.22, 0.22)
            dy = math.cos(phi)
            dz = math.sin(phi)
            d = Vector((dx, dy, dz)).normalized()
            length = random.uniform(0.55, 0.92)
        else:
            d = Vector((random.gauss(0, 1), random.gauss(0, 1), random.gauss(0, 1))).normalized()
            length = random.uniform(r1 * 0.65, r1)
        a = Vector((ox, oy, oz)) + d * r0
        b = a + d * length
        look.tube_curve(f'Neutron {k}', [tuple(a), tuple(b)], 0.0045, n_mat)


def scene_gas_target():
    look.load_cad('sota-gas-target', cutaway=False, frame=IPR_FRAME)
    add_reflective_floor()
    random.seed(21)

    # D+ beam entering through 3-stage differential pumping into extended supersonic T2 gas target
    add_beam(-2.15, 1.12)
    # Supersonic Mach-3 vertical T2 gas plume rushing from upper Laval nozzle into lower diffuser!
    plume_mat, _ = look.emissive('T2Plume', (0.48, 0.36, 1.0), 12.0)
    for k in range(7):
        off_x = -0.10 + k * 0.033
        pts = [(0.70 + off_x, 0.0, AXIS_Z + 0.22), (0.70 + off_x * 1.4, 0.0, AXIS_Z), (0.70 + off_x * 1.9, 0.0, AXIS_Z - 0.24)]
        look.tube_curve(f'T2 jet {k}', pts, 0.010, plume_mat)
    # Extended 25 cm axial neutron emission zone (signature of a gas target vs point source!)
    for gx in (0.56, 0.70, 0.84):
        look.glow_ball(f'Gas reaction {gx}', (gx, 0.0, AXIS_Z), 0.12, (0.64, 0.90, 1.0), 28)
    add_neutrons((0.70, 0.0, AXIS_Z), count=18, r0=0.14, r1=0.72)
    a_mat, _ = look.emissive('AlphaRay', (1.0, 0.80, 0.22), 14.0)
    look.tube_curve('AAD alpha', [(0.70, 0.0, AXIS_Z), (-0.35, 0.72, AXIS_Z)], 0.008, a_mat)

    add_studio_rig((0.0, 0.0, 1.45), span=3.6, warm_pos=(-4.2, 4.6, 2.0), rim_pos=(4.6, -4.0, 3.4))
    bpy.context.scene.view_settings.exposure = -0.15
    look.camera((-4.4, 6.2, 3.95), (0.15, -0.05, 1.38), 38, 4.8, focus=(0.35, 0.0, 1.75))


def scene_liquid_lit():
    look.load_cad('sota-liquid-lit', cutaway=False, frame=IPR_FRAME)
    add_reflective_floor()
    random.seed(22)

    add_beam(-2.05, 0.06)
    # Shimmering flowing liquid-lithium curtain streaming down concave backplate
    li_mat, _ = look.emissive('LiCurtain', (0.35, 0.92, 0.88), 9.0)
    for k in range(6):
        oy = -0.08 + k * 0.032
        pts = [(-0.04, oy, AXIS_Z + 0.28), (0.04, oy, AXIS_Z), (0.01, oy, AXIS_Z - 0.30)]
        look.tube_curve(f'Li stream {k}', pts, 0.012, li_mat)
    # Intense 2x brighter D-T neutron burst (lower-Z Li stopping boost!)
    look.glow_ball('LiT core', (0.02, 0.0, AXIS_Z), 0.11, (0.78, 0.98, 1.0), 65)
    look.glow_ball('LiT halo', (0.02, 0.0, AXIS_Z), 0.34, (0.22, 0.82, 1.0), 14)
    add_neutrons((0.02, 0.0, AXIS_Z), count=20, r0=0.12, r1=0.78)
    # Subtle electromagnetic Lorentz-force coil glow in EM pump
    em_mat, _ = look.emissive('EMGlow', (1.0, 0.45, 0.12), 6.0)
    look.tube_curve('EM duct glow', [(-0.68, -0.78, 0.74), (0.12, -0.78, 0.74)], 0.022, em_mat)

    add_studio_rig((-0.15, 0.0, 1.45), span=3.6, warm_pos=(-4.4, 4.2, 2.0), rim_pos=(4.2, -4.4, 3.2))
    bpy.context.scene.view_settings.exposure = -0.15
    look.camera((-4.6, 6.0, 3.85), (0.0, -0.05, 1.38), 38, 4.8, focus=(0.0, 0.0, 1.75))


def scene_rfq_linac():
    look.load_cad('sota-rfq-linac', cutaway=False, frame=IPR_FRAME)
    add_reflective_floor()
    random.seed(23)

    # Compact ECRIS plasma + high-current CW bunched D+ beam accelerating through 4-vane RFQ!
    look.glow_ball('RFQ ECRIS', (-2.55, 0.0, AXIS_Z), 0.10, (1.0, 0.20, 0.58), 32)
    add_beam(-2.55, 2.82, r_core=0.016, r_halo=0.040)
    # Emissive RF standing-wave quadrupole field rings visible inside the cutaway copper vane cavity!
    rf_mat, _ = look.emissive('RFField', (1.0, 0.56, 0.16), 12.0)
    for k in range(8):
        rx = -0.60 + k * 0.10
        pts = [(rx, 0.09 * math.cos(t), AXIS_Z + 0.09 * math.sin(t)) for t in [i * math.tau / 20 for i in range(21)]]
        look.tube_curve(f'RF ring {k}', pts, 0.006, rf_mat)
    # RF waveguide power arcs from twin MW solid-state amplifier racks into couplers
    wg_mat, _ = look.emissive('RFWaveguide', (1.0, 0.34, 0.22), 9.0)
    for cx in (-0.26, 0.82):
        look.tube_curve(f'RF power {cx}', [(cx, -1.25, AXIS_Z), (cx, -0.35, AXIS_Z)], 0.014, wg_mat)

    add_studio_rig((0.15, -0.25, 1.50), span=4.8, warm_pos=(-5.2, 5.2, 2.4), rim_pos=(5.8, -4.5, 3.8))
    bpy.context.scene.view_settings.exposure = -0.10
    look.camera((0.45, 9.2, 4.10), (0.15, -0.15, 1.48), 36, 4.8, focus=(-0.25, 0.0, 1.85))


def scene_sic_hvps():
    look.load_cad('sota-sic-hvps', cutaway=False, frame=IPR_FRAME)
    add_reflective_floor()
    random.seed(24)

    # Internal compact ECRIS glow + accelerated beam emerging from pressurized SF6 tank!
    look.glow_ball('SF6 ECRIS', (-0.82, 0.0, AXIS_Z), 0.10, (1.0, 0.22, 0.60), 28)
    add_beam(-0.82, 2.35)
    # Subtle amber/cyan electrostatic grading halo along internal coaxial column inside cutaway pressure vessel
    hv_mat, _ = look.emissive('HVGrading', (1.0, 0.64, 0.18), 8.0)
    for k in range(6):
        gx = -0.32 + k * 0.22
        pts = [(gx, 0.245 * math.cos(t), AXIS_Z + 0.245 * math.sin(t)) for t in [i * math.tau / 24 for i in range(25)]]
        look.tube_curve(f'Grading glow {k}', pts, 0.005, hv_mat)
    # 100 kHz SiC inverter HF busbar pulse glow entering the tank
    sic_mat, _ = look.emissive('SiCPulse', (0.28, 0.92, 0.65), 11.0)
    look.tube_curve('SiC feed', [(-0.72, -1.42, AXIS_Z - 0.52), (-0.72, -0.76, AXIS_Z - 0.52)], 0.016, sic_mat)

    add_studio_rig((0.20, -0.35, 1.55), span=4.5, warm_pos=(-4.8, 5.4, 2.6), rim_pos=(5.4, -4.2, 3.8))
    bpy.context.scene.view_settings.exposure = -0.10
    look.camera((0.35, 8.6, 3.85), (0.20, -0.20, 1.55), 37, 4.8, focus=(-0.10, 0.0, 1.85))


def scene_halbach_pm():
    look.load_cad('sota-halbach-pm', cutaway=False, frame=IPR_FRAME)
    add_reflective_floor()
    random.seed(25)

    # Swirling 2.45 GHz ECR plasma inside the 12-wedge SmCo5 Halbach ring + pure D+ beam through PM quad triplet!
    look.glow_ball('Halbach ECR', (-1.48, 0.0, AXIS_Z), 0.10, (1.0, 0.18, 0.56), 34)
    add_beam(-1.48, 2.08)
    # Magnetic flux field loops glowing subtly around the Halbach ECRIS & PM quadrupole triplet
    b_mat, _ = look.emissive('HalbachFlux', (0.34, 0.88, 1.0), 6.0)
    for k in range(6):
        ang = k * math.pi / 3
        pts = [
            (-1.82 + 0.68 * i / 16, 0.255 * math.cos(ang), AXIS_Z + 0.255 * math.sin(ang))
            for i in range(17)
        ]
        look.tube_curve(f'B field {k}', pts, 0.004, b_mat)
    # Molecular D2+ dump beam peeling off inside permanent-magnet dipole
    mol_mat, _ = look.emissive('PMDump', (1.0, 0.50, 0.14), 10.0)
    look.tube_curve('D2 dump', [(-0.62, 0.0, AXIS_Z), (-0.34, 0.22, AXIS_Z)], 0.009, mol_mat)

    add_studio_rig((-0.15, 0.15, 1.45), span=4.4, warm_pos=(-5.0, 4.8, 2.4), rim_pos=(5.2, -4.4, 3.6))
    bpy.context.scene.view_settings.exposure = -0.10
    look.camera((0.15, 8.6, 3.85), (-0.15, 0.10, 1.42), 37, 4.8, focus=(-0.45, 0.0, 1.85))


def scene_spin_polarized():
    look.load_cad('sota-spin-polarized', cutaway=False, frame=IPR_FRAME)
    add_reflective_floor()
    random.seed(26)

    # Atomic-beam RF dissociator glow + spin-polarized D+ beam + aligned spin arrows + anisotropic sin^2(theta) neutrons!
    look.glow_ball('ABS plasma', (-2.42, 0.0, AXIS_Z), 0.085, (1.0, 0.24, 0.64), 30)
    add_beam(-2.42, 1.82, core_color=(0.40, 0.92, 1.0), halo_color=(0.14, 0.62, 1.0))
    # Visible parallel spin-alignment vertical vectors along the polarized beam & inside the 4 K Helmholtz cell!
    spin_mat, _ = look.emissive('SpinArrow', (1.0, 0.78, 0.18), 14.0)
    for sx in (-1.35, -0.45, 0.35, 1.12, 1.82):
        look.tube_curve(f'Spin vec {sx}', [(sx, 0.0, AXIS_Z - 0.07), (sx, 0.0, AXIS_Z + 0.12)], 0.008, spin_mat)
    # Cryogenic 4 K hyperpolarized target glow (1.5x J=3/2+ resonance boost!)
    look.glow_ball('Polarized core', (1.82, 0.0, AXIS_Z), 0.11, (0.82, 0.98, 1.0), 68)
    look.glow_ball('Polarized halo', (1.82, 0.0, AXIS_Z), 0.30, (0.30, 0.85, 1.0), 15)
    # Anisotropic sin^2(theta) neutron donut steered perpendicular to beam axis!
    add_neutrons((1.82, 0.0, AXIS_Z), count=22, r0=0.14, r1=0.85, aniso_sin2=True)

    add_studio_rig((-0.20, 0.0, 1.55), span=5.0, warm_pos=(-5.4, 5.0, 2.4), rim_pos=(5.8, -4.6, 3.8))
    bpy.context.scene.view_settings.exposure = -0.10
    look.camera((0.10, 9.6, 4.15), (-0.15, 0.0, 1.55), 36, 4.8, focus=(0.40, 0.0, 1.85))


SCENES = {
    'gas-target': scene_gas_target,
    'liquid-lit': scene_liquid_lit,
    'rfq-linac': scene_rfq_linac,
    'sic-hvps': scene_sic_hvps,
    'halbach-pm': scene_halbach_pm,
    'spin-polarized': scene_spin_polarized,
}


if __name__ == '__main__':
    argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    samples = 96
    targets = []
    i = 0
    while i < len(argv):
        if argv[i] == '--samples' and i + 1 < len(argv):
            samples = int(argv[i + 1])
            i += 2
        else:
            targets.append(argv[i])
            i += 1
    if not targets:
        targets = list(ALL_SOTA_IDS)
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    for sid in targets:
        look.reset(width=1600, height=900, samples=samples, preview=False)
        SCENES[sid]()
        out_png = OUT_DIR / f'sota-{sid}.png'
        look.save(out_png)
        print(f'SOTA_HERO {out_png}', flush=True)
