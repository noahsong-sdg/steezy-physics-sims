"""Compare initial-material group folds with direct reaction tallies."""
import json
from pathlib import Path
import sys
import numpy as np
import openmc
from current_activation_spectra import ROOT, XS, verify, sha
from activation_rates import read_cross_sections, group_average
from audit_current_activation_spectra import comparison


def macroscopic(material, library, edges, cache):
    total = np.zeros((2, len(edges)-1))
    paths = []
    for nuclide, density in material.get_nuclide_atom_densities().items():
        entry = library.get_by_material(nuclide, 'neutron')
        if entry is None:
            raise ValueError(f'Missing initial-material neutron evaluation: {nuclide}')
        path = str(entry['path'])
        if path not in cache:
            cache[path] = read_cross_sections(path)
        data = cache[path]
        paths.append(Path(path))
        for index, mt in enumerate((102, 16)):
            if mt in data.reactions:
                function = next(iter(data.reactions[mt].xs.values()))
                total[index] += density*group_average(function, edges)
    return total, paths


def run(folder):
    folder = Path(folder).resolve()
    campaign = json.loads((folder/'campaign.json').read_text())
    audit = json.loads((folder/'audit.json').read_text())
    if not campaign['complete'] or audit['qualified'] is not False:
        raise ValueError('Require the complete sampled and audited campaign.')
    verify(campaign['dependencies']); verify(audit['sha256'])
    library = openmc.data.DataLibrary.from_xml(XS)
    cache, records, paths = {}, [], [Path(__file__), folder/'campaign.json', folder/'audit.json', XS,
        ROOT/'scripts/salamander/activation_rates.py', ROOT/'docs/requirements/studies/S-02-CURRENT-SPECTRUM-FOLD.md']
    for row in campaign['runs']:
        path = Path(row['result'])
        if sha(path) != row['resultSHA256']:
            raise ValueError('Changed current spectrum.')
        result = json.loads(path.read_text())
        verify(result['inputSHA256']); paths.append(path)
        materials = openmc.Materials.from_xml(path.parent/'materials.xml')
        by_name = {m.name: m for m in materials}
        flux, error = np.asarray(result['flux']), np.asarray(result['fluxSE'])
        edges = np.asarray(result['energyEdgesEV'])
        folded = np.zeros((*flux.shape[:2], 2)); folded_se = folded.copy()
        depth = result['depth']
        for material, selection in ((by_name['Li7-H3 scenario inventory'], slice(0, depth)), (by_name[row['backing']], slice(depth, 2*depth))):
            xs, used = macroscopic(material, library, edges, cache)
            paths += used
            folded[:, selection] = flux[:, selection]@xs.T
            folded_se[:, selection] = error[:, selection]@xs.T
        direct, direct_se = np.asarray(result['direct'])[..., 2:4], np.asarray(result['directSE'])[..., 2:4]
        checks = [dict(score=score, **comparison(folded[..., i], folded_se[..., i], direct[..., i], direct_se[..., i], False))
            for i, score in enumerate(('(n,gamma)', '(n,2n)'))]
        records.append(dict(backing=row['backing'], depth=depth, energyRefinement=row['energyRefinement'], seed=row['seed'],
            checks=checks, foldedPerCM3S=folded.tolist(), conservativeSEPerCM3S=folded_se.tolist()))
    output = dict(status='INITIAL_MATERIAL_FOLD_PASS' if all(c['passed'] for r in records for c in r['checks']) else 'INITIAL_MATERIAL_FOLD_LIMIT',
        qualified=False, appIntegrationAllowed=False, runs=records,
        sha256={str(p): sha(p) for p in set(paths)})
    with (folder/'group-fold.json').open('x') as stream:
        json.dump(output, stream, indent=2); stream.write('\n')
    print(output['status'])
    print('Maximum relative difference', max(c['maximumRelativeDifference'] for r in records for c in r['checks']))


if __name__ == '__main__':
    run(sys.argv[1])
