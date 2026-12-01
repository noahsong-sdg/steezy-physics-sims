"""Test fast-neutron detector importance with a retained multigroup library."""
import argparse
import json
import os
import math
from pathlib import Path
import openmc
from official_fng import CELLS, sha
from steel_cadis_pilot import window_coverage, configure_importance_domain
from steel_multigroup_balance import require_balanced_library
from lxml import etree


def load_multigroup_model(path):
    """Restore macro names omitted by the installed OpenMC XML reader."""
    model = openmc.Model.from_model_xml(path)
    elements = etree.parse(path).findall('materials/material')
    materials = {m.id:m for m in model.materials}
    for element in elements:
        macros = element.findall('macroscopic')
        if len(macros) != 1 or element.findall('nuclide'):
            raise ValueError('This importance model requires one macro dataset per material.')
        material = materials[int(element.get('id'))]
        name = macros[0].get('name')
        imported = material.to_xml_element().find('macroscopic')
        if imported is None:
            material.add_macroscopic(name)
        elif imported.get('name') != name:
            raise ValueError('Imported macroscopic material differs from XML.')
    return model


def detector_flux_target(energy_min_ev=1e6):
    """Set the energy range without changing the physical benchmark tallies."""
    if isinstance(energy_min_ev, bool) or not isinstance(energy_min_ev, (int, float)) or not math.isfinite(energy_min_ev) or not 0 <= energy_min_ev < 20e6:
        raise ValueError('Supply a finite lower energy from zero to less than 20 MeV.')
    tally = openmc.Tally(name='deep_detector_fast_flux' if energy_min_ev == 1e6 else 'deep_detector_flux')
    tally.filters = [openmc.CellFilter(CELLS[1][8:]), openmc.EnergyFilter([energy_min_ev, 20e6])]
    tally.scores = ['flux']
    return tally


def run(source, output, rays=100000, batches=100, inactive=30, seed=2201, energy_min_ev=1e6):
    if any(not isinstance(v, int) or isinstance(v, bool) for v in [rays, batches, inactive, seed]) or rays<1 or batches<2 or not 0<=inactive<batches or seed<1:
        raise ValueError('Supply positive rays and seed, and more batches than inactive batches.')
    tally = detector_flux_target(energy_min_ev)
    source, output = Path(source).resolve(), Path(output).resolve()
    if output.exists():
        raise FileExistsError(output)
    inputs = [source/name for name in ['model.xml', 'pilot.json']]
    model = load_multigroup_model(source/'model.xml')
    inputs.append(Path(model.materials.cross_sections))
    balance = require_balanced_library(model.materials.cross_sections)
    generators = model.settings.weight_window_generators
    if len(generators) != 1:
        raise ValueError('The FNG importance study requires one weight-window generator.')
    domain = configure_importance_domain(model, generators[0].mesh)
    model.tallies = openmc.Tallies([tally])
    for generator in model.settings.weight_window_generators:
        generator.targets = [tally.id]
    model.settings.batches = batches
    model.settings.inactive = inactive
    model.settings.particles = rays
    model.settings.seed = seed
    output.mkdir(parents=True)
    record = dict(qualified=False, status='started', target=f'flux from {energy_min_ev:g} to 20000000 eV in last five group-1 detectors; not IRDFF response',
                  targetEnergyBoundsEv=[energy_min_ev, 20e6],
                  raysPerBatch=rays, batches=batches, inactive=inactive, seed=seed, integrationDomain=domain,
                  multigroupBalance=balance,
                  inputSHA256={str(p):sha(p) for p in inputs+[Path(__file__).resolve(),Path(__file__).with_name('steel_cadis_pilot.py'),Path(__file__).with_name('steel_multigroup_balance.py')]})
    previous = Path.cwd()
    try:
        os.chdir(output)
        model.export_to_xml()
        model.run()
        coverage = window_coverage(openmc.WeightWindowsList.from_hdf5(output/'weight_windows.h5'))
        record.update(status='complete' if coverage['usable'] else 'unusable', coverage=coverage,
                      weightWindowsSHA256=sha(output/'weight_windows.h5'))
    except Exception as error:
        record.update(status='failed', error=str(error))
        raise
    finally:
        os.chdir(previous)
        (output/'pilot.json').write_text(json.dumps(record, indent=2)+'\n')


if __name__ == '__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('source'); parser.add_argument('output')
    parser.add_argument('--rays',type=int,default=100000)
    parser.add_argument('--batches',type=int,default=100)
    parser.add_argument('--inactive',type=int,default=30)
    parser.add_argument('--seed',type=int,default=2201)
    parser.add_argument('--energy-min-ev',type=float,default=1e6)
    args=parser.parse_args(); run(args.source,args.output,args.rays,args.batches,args.inactive,args.seed,args.energy_min_ev)
