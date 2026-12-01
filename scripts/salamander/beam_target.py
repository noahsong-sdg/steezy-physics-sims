"""Offline SALAMANDER case. OpenMC uses cm, eV, g/cm3; MOOSE uses SI units."""
import argparse
import json
import os
from pathlib import Path
import subprocess
import time
import numpy as np
import openmc

STACK = Path(os.environ.get('SALAMANDER_ROOT', '/Users/noahs/Developer/SALAMANDER'))
CONDA = os.environ.get('SALAMANDER_CONDA', '/Users/noahs/Developer/salamander-env/bin/conda')
XS = Path(os.environ.get('OPENMC_CROSS_SECTIONS', str(STACK / 'cross_sections/endfb-vii.1-hdf5/cross_sections.xml')))


def model(snapshot, directory, backing, particles, seed, sectors=64, depth=8, low_variance=False):
    """Preserve the numerical target column; exclude illustrative vessel parts."""
    s = json.loads(Path(snapshot).read_text())
    directory = Path(directory)
    directory.mkdir(parents=True, exist_ok=False)
    (directory / 'source.json').write_text(json.dumps(s, indent=2)+'\n')
    openmc.reset_auto_ids()
    openmc.config['cross_sections'] = str(XS)
    film = openmc.Material(material_id=1, name='Li7-H3 scenario inventory')
    film.add_nuclide('Li7', 1)
    film.add_nuclide('H3', 1)
    # Two atoms per formula unit; convert atoms/m3 to atoms/(barn cm).
    film.set_density('atom/b-cm', 2*s['formulaDensityPerM3']*1e-30)
    metal = openmc.Material(material_id=2, name=backing)
    if backing == 'copper':
        metal.add_element('Cu', 1)
        metal.set_density('g/cm3', 8.96)  # Explicit room-temperature scenario density.
    else:
        # NIST SRM 1155a Table 1, certified central mass fractions (%).
        # Normalize the listed constituents; omit reference-only and trace constituents.
        fractions = dict(C=.0260, Co=.225, Cr=17.803, Cu=.2431, Fe=64.71,
                         Mn=1.593, Mo=2.188, Nb=.0082, Ni=12.471, P=.0271,
                         Si=.521, Ti=.0039, V=.0725, W=.0809)
        for element, fraction in fractions.items():
            metal.add_element(element, fraction/sum(fractions.values()), 'wo')
        metal.set_density('g/cm3', 8.0)  # Explicit scenario density, not a certificate value.
    for material in (film, metal):
        material.temperature = 293.15
    materials = openmc.Materials([film, metal])
    materials.cross_sections = str(XS)
    radius = s['radiusM']*100
    thickness = s['target']['filmThicknessM']*100
    end = thickness+s['target']['backingThicknessM']*100
    cylinder = openmc.ZCylinder(r=radius, boundary_type='vacuum')
    front = openmc.ZPlane(z0=0, boundary_type='vacuum')
    interface = openmc.ZPlane(z0=thickness)
    back = openmc.ZPlane(z0=end, boundary_type='vacuum')
    cells = [openmc.Cell(cell_id=100, fill=film, region=-cylinder & +front & -interface),
             openmc.Cell(cell_id=200, fill=metal, region=-cylinder & +interface & -back)]
    geometry = openmc.Geometry(cells)
    settings = openmc.Settings()
    settings.run_mode = 'fixed source'
    settings.particles, settings.batches, settings.seed = particles, 30, seed
    settings.photon_transport = True
    settings.electron_treatment = 'led'
    settings.temperature = {'method': 'nearest', 'tolerance': 10}
    settings.source = [openmc.IndependentSource(
        space=openmc.stats.CylindricalIndependent(
            r=openmc.stats.PowerLaw(0, radius, 1), phi=openmc.stats.Uniform(0, 2*np.pi),
            z=openmc.stats.Uniform(b['z0M']*100, b['z1M']*100)),
        angle=openmc.stats.Isotropic(),
        energy=openmc.stats.Discrete([b['energyEV']], [1]),
        strength=b['probability']/s['result']['fusionProbability']) for b in s['bins']]
    settings.statepoint = {'batches': [30]}
    tallies = openmc.Tallies()
    cell_filter = openmc.CellFilter(cells)
    for name, filters in [('material_heating', [cell_filter]),
                          ('particle_heating', [cell_filter, openmc.ParticleFilter(['neutron', 'photon', 'electron', 'positron'])])]:
        tally = openmc.Tally(name=name)
        tally.filters, tally.scores, tally.estimator = filters, ['heating'], 'collision'
        tallies.append(tally)
    mesh = openmc.RectilinearMesh()
    mesh.x_grid, mesh.y_grid = [-radius, radius], [-radius, radius]
    mesh.z_grid = np.r_[np.linspace(0, thickness, depth+1), np.linspace(thickness, end, depth+1)[1:]]
    spatial = openmc.Tally(name='depth_heating')
    mesh_filter = openmc.MeshFilter(mesh)
    spatial.filters, spatial.scores, spatial.estimator = [mesh_filter], ['heating'], 'collision'
    tallies.append(spatial)
    if low_variance:
        neutron_filter = openmc.ParticleFilter(['neutron'])
        other_filter = openmc.ParticleFilter(['photon', 'electron', 'positron'])
        for name, filters, estimator in [
                ('neutron_track', [cell_filter, neutron_filter], 'tracklength'),
                ('neutron_depth_track', [mesh_filter, neutron_filter], 'tracklength'),
                ('other_depth', [mesh_filter, other_filter], 'collision'),
                ('other_total', [other_filter], 'collision')]:
            tally = openmc.Tally(name=name)
            tally.filters, tally.scores, tally.estimator = filters, ['heating'], estimator
            tallies.append(tally)
    openmc.Model(geometry, materials, settings, tallies).export_to_xml(directory)
    rate = s['result']['neutronRateS']
    # The polygon mesh maps cell integrals only. It does not solve temperatures.
    text = f'''# SI mesh units. OpenMC geometry uses cm. No temperature feedback.
# App material-mode defaults; NIST SRM 1155a composition for stainless steel.
[Mesh]
  [disk]
    type = AnnularMeshGenerator
    nr = 2
    nt = {sectors}
    rmin = 0
    rmax = {s['radiusM']}
    quad_subdomain_id = 0
    tri_subdomain_id = 1
  []
  [layers]
    type = AdvancedExtruderGenerator
    input = disk
    heights = '{s['target']['filmThicknessM']} {s['target']['backingThicknessM']}'
    num_layers = '2 2'
    direction = '0 0 1'
    subdomain_swaps = '0 1 1 1; 0 2 1 2'
  []
[]
[Problem]
  type = OpenMCCellAverageProblem
  scaling = 100
  cell_level = 0
  source_strength = {rate}
  [Tallies]
    [heat]
      type = CellTally
      score = heating
      name = nuclear_heating
      block = '1 2'
      output = unrelaxed_tally_std_dev
    []
  []
[]
[Postprocessors]
  [nuclear_heat_W]
    type = ElementIntegralVariablePostprocessor
    variable = nuclear_heating
  []
[]
[Executioner]
  type = Transient
  num_steps = 1
[]
[Outputs]
  csv = true
[]
'''
    (directory / 'transport.i').write_text(text)
    return s


def run(directory):
    directory = Path(directory).resolve()
    command = [CONDA, 'run', '-n', 'moose', '--no-capture-output',
               str(STACK / 'salamander-opt'), '-i', 'transport.i']
    start = time.perf_counter()
    with (directory / 'run.log').open('w') as log:
        process = subprocess.run(command, cwd=directory, stdout=log, stderr=subprocess.STDOUT,
                                 env=dict(os.environ, OMP_NUM_THREADS='1', OPENMC_CROSS_SECTIONS=str(XS)))
    record = dict(command=command, exit_code=process.returncode, seconds=time.perf_counter()-start)
    (directory / 'run.json').write_text(json.dumps(record, indent=2)+'\n')
    if process.returncode:
        raise SystemExit((directory / 'run.log').read_text())
    return record


def results(directory):
    directory = Path(directory)
    s = json.loads((directory / 'source.json').read_text())
    factor = s['sourceEVJ']*s['result']['neutronRateS']
    with openmc.StatePoint(directory / 'statepoint.30.h5') as sp:
        output = dict(seed=int(sp.seed), particles=int(sp.n_particles), batches=int(sp.n_batches))
        for tally in sp.tallies.values():
            name = tally.name
            if name not in ['material_heating', 'particle_heating', 'depth_heating',
                            'neutron_track', 'neutron_depth_track', 'other_depth', 'other_total']:
                continue
            output[name] = dict(meanW=(tally.mean.ravel()*factor).tolist(),
                                standardErrorW=(tally.std_dev.ravel()*factor).tolist())
    (directory / 'results.json').write_text(json.dumps(output, indent=2)+'\n')
    return output


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('snapshot')
    parser.add_argument('directory')
    parser.add_argument('--backing', choices=['copper', 'stainless316'], required=True)
    parser.add_argument('--particles', type=int, default=10000)
    parser.add_argument('--seed', type=int, default=101)
    parser.add_argument('--sectors', type=int, default=64)
    parser.add_argument('--depth', type=int, default=8)
    parser.add_argument('--run', action='store_true')
    args = parser.parse_args()
    model(args.snapshot, args.directory, args.backing, args.particles, args.seed, args.sectors, args.depth)
    if args.run:
        run(args.directory)
        print(json.dumps(results(args.directory), indent=2))
