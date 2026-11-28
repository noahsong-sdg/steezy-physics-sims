"""Test fast-neutron detector importance with a retained multigroup library."""
import argparse
import json
import os
from pathlib import Path
import openmc
from official_fng import CELLS, sha
from steel_cadis_pilot import window_coverage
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


def run(source, output):
    source, output = Path(source).resolve(), Path(output).resolve()
    if output.exists():
        raise FileExistsError(output)
    inputs = [source/name for name in ['model.xml', 'mgxs.h5', 'pilot.json']]
    model = load_multigroup_model(source/'model.xml')
    tally = openmc.Tally(name='deep_detector_fast_flux')
    tally.filters = [openmc.CellFilter(CELLS[1][8:]), openmc.EnergyFilter([1e6,20e6])]
    tally.scores = ['flux']
    model.tallies = openmc.Tallies([tally])
    for generator in model.settings.weight_window_generators:
        generator.targets = [tally.id]
    model.settings.batches = 100
    model.settings.inactive = 30
    model.settings.particles = 100000
    model.settings.seed = 2201
    output.mkdir(parents=True)
    record = dict(qualified=False, status='started', target='integrated 1-20 MeV flux in last five group-1 detectors; not IRDFF response',
                  raysPerBatch=100000, batches=100, inactive=30,
                  inputSHA256={str(p):sha(p) for p in inputs+[Path(__file__).resolve(),Path(__file__).with_name('steel_cadis_pilot.py')]})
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
    args=parser.parse_args(); run(args.source,args.output)
