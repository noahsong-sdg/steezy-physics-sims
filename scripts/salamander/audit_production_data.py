"""Locate reviewed production closure errors before or after data processing."""
import io
import json
from pathlib import Path
import sys
from xml.etree import ElementTree as ET
import zipfile
import numpy as np
import openmc.data
from activation_rates import group_average, read_cross_sections
from branch_sensitivity import SIGNATURES, products
from reaction_energy import ARCHIVE, evaluations, reaction_q
from radiation_accounting import sha

ROOT = Path(__file__).resolve().parents[2]
BASE = Path('/Users/noahs/Developer/fusion-framework-benchmark')
SPECTRUM = BASE/'activation-spectrum-steel-n16-r2-202'


def gauss_average(functions, edges):
    """Integrate one linear function or the product of two linear functions."""
    if not 1 <= len(functions) <= 2 or any(any(i != 2 for i in f.interpolation) for f in functions):
        raise ValueError('Supply one or two linear tabulated functions.')
    edges = np.asarray(edges)
    if not np.isfinite(edges).all() or np.any(np.diff(edges) <= 0):
        raise ValueError('Energy boundaries must be finite and increase.')
    knots = np.unique(np.concatenate([edges]+[f.x[(f.x > edges[0]) & (f.x < edges[-1])] for f in functions]))
    left, right = knots[:-1], knots[1:]
    mid, half = (left+right)/2, (right-left)/2
    samples = np.stack([mid-half/np.sqrt(3), mid+half/np.sqrt(3)])
    values = np.ones_like(samples)
    for f in functions:
        values *= np.interp(samples, f.x, f.y, left=0, right=0)
    integral = half * values.sum(axis=0)
    groups = np.searchsorted(edges, mid, side='right')-1
    return np.bincount(groups, weights=integral, minlength=len(edges)-1)/np.diff(edges)


def relative(left, right):
    left, right = np.asarray(left), np.asarray(right)
    if np.any(right <= 0):
        raise ValueError('The folded reference rate must be positive.')
    return float(np.max(np.abs(left-right)/right))


def material(path, name):
    matches = [m for m in ET.parse(path).findall('material') if m.get('name') == name]
    if len(matches) != 1:
        raise ValueError('Expected one named material.')
    m = matches[0]
    return dict(temperature=m.get('temperature'), density=m.find('density').attrib,
                nuclides=sorted([sorted(n.attrib.items()) for n in m.findall('nuclide')]))


def run(output):
    output = Path(output)
    if output.exists():
        raise FileExistsError(output)
    spectrum_path = SPECTRUM/'spectrum-results.json'
    spectrum = json.loads(spectrum_path.read_text())
    if any(sha(SPECTRUM/name) != digest for name, digest in spectrum['inputSHA256'].items()):
        raise ValueError('The retained spectrum inputs changed.')
    edges, flux = np.asarray(spectrum['energyEdgesEV']), np.asarray(spectrum['flux'])
    library = BASE/'activation-data/activation-library-v3.xml'
    paths = {n: Path(r['path']) for r in openmc.data.DataLibrary.from_xml(library).libraries
             if r['type'] == 'neutron' for n in r['materials']}
    entries = evaluations(ARCHIVE)
    dependencies = [Path(__file__), ARCHIVE, library, spectrum_path,
                    ROOT/'docs/requirements/studies/S-02-ACTIVATION-DATA-CLOSURE.md']
    dependencies += [Path(__file__).with_name(n+'.py') for n in
                     ('activation_rates', 'branch_sensitivity', 'lumped_products', 'reaction_energy', 'radiation_accounting')]
    result = dict(qualified=False, appIntegrationAllowed=False, channels=[], materialChecks=[])
    with zipfile.ZipFile(ARCHIVE) as archive:
        for parent, mt in SIGNATURES:
            evaluation = openmc.data.endf.Evaluation(io.StringIO(archive.read(entries[parent]).decode()))
            _, original = reaction_q(evaluation, mt)
            processed = next(iter(read_cross_sections(paths[parent]).reactions[mt].xs.values()))
            partials = products(evaluation, parent, mt, edges, original)
            raw_rates, processed_rates = [flux @ group_average(f, edges) for f in (original, processed)]
            production_rates = flux @ sum(partials.values())
            section = 9 if (9, mt) in evaluation.section else 10
            stream = io.StringIO(evaluation.section[section, mt])
            head = openmc.data.endf.get_head_record(stream)
            independent = np.zeros(len(edges)-1)
            for _ in range(head[4]):
                _, function = openmc.data.endf.get_tab1_record(stream)
                independent += gauss_average([original, function] if section == 9 else [function], edges)
            controls = [relative(flux @ independent, production_rates),
                        relative(flux @ gauss_average([original], edges), raw_rates),
                        relative(flux @ gauss_average([processed], edges), processed_rates)]
            closure = relative(production_rates, raw_rates)
            result['channels'].append(dict(parent=parent, mt=mt, productionMF=section,
                originalProductionClosureRelative=closure,
                processedVsOriginalRelative=relative(processed_rates, raw_rates),
                independentIntegrationRelative=max(controls), integrationPassed=max(controls) < 1e-8,
                originalProductionClosurePassed=closure <= .001))
            dependencies.append(paths[parent])
    current = ROOT/'output/graduate-study-losses-20261130/transport-v2/stainless316-r4-z16-s202'
    for name in ('stainless316', 'Li7-H3 scenario inventory'):
        result['materialChecks'].append(dict(name=name,
            identical=material(SPECTRUM/'materials.xml', name) == material(current/'materials.xml', name)))
    for directory in (SPECTRUM, current):
        dependencies += [directory/n for n in ('materials.xml', 'geometry.xml')]
    dependencies += [SPECTRUM/'source.json', current.parent/'stainless316-source.json']
    old_source = json.loads((SPECTRUM/'source.json').read_text())
    new_source = json.loads((current.parent/'stainless316-source.json').read_text())
    result['sourceChecks'] = {key: old_source[key] == new_source[key] for key in
                              ('beam', 'radiusM', 'formulaDensityPerM3', 'bins')}
    result['sourceChecks']['geometryByteIdentical'] = sha(SPECTRUM/'geometry.xml') == sha(current/'geometry.xml')
    result['sourceChecks']['oldNeutronRateS'] = old_source['result']['neutronRateS']
    result['sourceChecks']['currentNeutronRateS'] = new_source['result']['neutronRateS']
    result['sourceChecks']['oldBeamAreaM2'] = old_source['beam']['beamAreaM2']
    result['sourceChecks']['currentBeamAreaM2'] = new_source['beam']['beamAreaM2']
    result['integrationPassed'] = all(c['integrationPassed'] for c in result['channels'])
    result['productionClosurePassed'] = all(c['originalProductionClosurePassed'] for c in result['channels'])
    result['sha256'] = {str(p): sha(p) for p in set(dependencies)}
    output.parent.mkdir(parents=True, exist_ok=True)
    with output.open('x') as stream:
        json.dump(result, stream, indent=2, sort_keys=True)
        stream.write('\n')
    print(json.dumps({k: v for k, v in result.items() if k != 'sha256'}, indent=2))
    if not result['integrationPassed']:
        raise SystemExit('Independent integration failed.')


if __name__ == '__main__':
    run(sys.argv[1])
