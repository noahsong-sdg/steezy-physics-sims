"""Verify weighted source equivalence and compare retained analogue controls."""
import json
from pathlib import Path
import sys
import xml.etree.ElementTree as ET
import numpy as np
import openmc
from current_activation_spectra import sha, verify
from audit_current_activation_spectra import audit, comparison


def source_check(settings, parent, edges):
    actual, original = settings.source, parent.source
    intervals = len(edges)-1
    if settings.uniform_source_sampling is not True or len(actual) != len(original)*intervals:
        raise ValueError('Missing weighted uniform source sampling.')
    strengths, first, second = [], [], []
    for index, old in enumerate(original):
        if not isinstance(old.angle, openmc.stats.Isotropic):
            raise ValueError('The physical source is not isotropic.')
        for j, (low, high) in enumerate(zip(edges, edges[1:])):
            new = actual[index*intervals+j]
            angle = new.angle
            if not isinstance(angle, openmc.stats.PolarAzimuthal) or not np.allclose(angle.reference_uvw, [0., 0., 1.]):
                raise ValueError('Changed angular reference.')
            if (angle.mu.a, angle.mu.b, angle.phi.a, angle.phi.b) != (low, high, 0., 2*np.pi):
                raise ValueError('Changed angular stratum.')
            expected = old.strength*(high-low)/2
            if not np.isclose(new.strength, expected, rtol=1e-14, atol=0):
                raise ValueError('Incorrect physical stratum strength.')
            strengths.append(new.strength)
            first.append((low+high)/2); second.append((low*low+low*high+high*high)/3)
            # Compare every remaining source field after removing the declared angle/strength change.
            new.angle, new.strength = old.angle, old.strength
            if ET.tostring(new.to_xml_element()) != ET.tostring(old.to_xml_element()):
                raise ValueError('Position, energy, time, particle, or constraints changed.')
    probability = np.array(strengths)/sum(strengths)
    moments = [float(probability.sum()), float(probability@first), float(probability@second)]
    if not np.allclose(moments, [1., 0., 1/3], rtol=1e-14, atol=1e-14):
        raise ValueError('Incorrect weighted source moments.')
    return moments


def run(folder):
    folder = Path(folder).resolve()
    campaign = json.loads((folder/'campaign.json').read_text())
    previous = Path(campaign['analogueParent'])
    analogue = json.loads((previous/'campaign.json').read_text())
    generic = audit(folder)
    comparisons, moments, paths = [], [], [Path(__file__), folder/'campaign.json', previous/'campaign.json']
    for row in campaign['runs']:
        path = Path(row['result'])
        data = json.loads(path.read_text())
        old_row = next(r for r in analogue['runs'] if all(r[k] == row[k] for k in ('backing', 'depth', 'energyRefinement', 'seed')))
        old_path = Path(old_row['result'])
        if sha(old_path) != old_row['resultSHA256']:
            raise ValueError('Changed analogue control.')
        old = json.loads(old_path.read_text())
        actual_settings = openmc.Settings.from_xml(path.parent/'settings.xml')
        parent_settings = openmc.Settings.from_xml(old_path.parent/'settings.xml')
        moments.append(dict(backing=row['backing'], depth=row['depth'], seed=row['seed'],
            values=source_check(actual_settings, parent_settings, np.array(data['muEdges']))))
        comparisons.append(dict(backing=row['backing'], depth=row['depth'], seed=row['seed'],
            **comparison(data['direct'], data['directSE'], old['direct'], old['directSE'], False)))
        paths += [path, old_path]
    verify(generic['sha256'])
    result = dict(status='WEIGHTED_SOURCE_CONTROL_PASS' if all(c['passed'] for c in comparisons) else 'WEIGHTED_SOURCE_CONTROL_LIMIT',
        qualified=False, appIntegrationAllowed=False, diagnosticStatus=generic['status'], moments=moments,
        analogueComparisons=comparisons, sha256={str(p.resolve()): sha(p) for p in paths})
    with (folder/'weighted-source-audit.json').open('x') as stream:
        json.dump(result, stream, indent=2); stream.write('\n')
    print(result['status'], generic['status'])


if __name__ == '__main__':
    run(sys.argv[1])
