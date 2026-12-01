"""Retrospective initial-material rate budget; this is not a decay-heat bound."""
import json
from pathlib import Path
import sys
import numpy as np
from current_activation_spectra import sha, verify


def run(folder):
    folder = Path(folder).resolve()
    campaign = json.loads((folder/'campaign.json').read_text())
    audit = json.loads((folder/'audit.json').read_text())
    verify(campaign['dependencies']); verify(audit['sha256'])
    cases, paths = [], [Path(__file__), folder/'campaign.json', folder/'audit.json']
    for backing in ('copper', 'stainless316'):
        rows = [r for r in campaign['runs'] if r['backing'] == backing and r['depth'] == 16]
        if len(rows) != 2 or {r['seed'] for r in rows} != {101, 202}:
            raise ValueError('Require both finest independent seeds.')
        data = []
        for row in rows:
            path = Path(row['result']); paths.append(path)
            if sha(path) != row['resultSHA256']:
                raise ValueError('Changed finest spectrum.')
            data.append(json.loads(path.read_text()))
        a, b = data
        volume = np.asarray(a['volumesCM3'])
        if a['volumesCM3'] != b['volumesCM3']:
            raise ValueError('Different seed region volumes.')
        mean = (np.asarray(a['direct'])+np.asarray(b['direct']))/2
        error = np.hypot(a['directSE'], b['directSE'])/2
        regions = []
        for name, selection in (('film', slice(0, 16)), ('backing', slice(16, 32))):
            for index, score in enumerate(a['scores'][1:], 1):
                rates = mean[:, selection, index]*volume[:, selection]
                errors = error[:, selection, index]*volume[:, selection]
                unresolved = error[:, selection, index] > .10*mean[:, selection, index]
                regions.append(dict(region=name, score=score, ratePerS=float(rates.sum()),
                    conservativeSEPerS=float(errors.sum()), highRelativeErrorRegions=int(unresolved.sum()),
                    highRelativeErrorRatePerS=float(rates[unresolved].sum())))
        cases.append(dict(backing=backing, regions=regions))
    result = dict(qualified=False, appIntegrationAllowed=False, posthoc=True, cases=cases,
        scope='Initial-material direct reaction totals only; no complete product, daughter, decay energy, or deposited-heat account.',
        sha256={str(p.resolve()): sha(p) for p in paths})
    with (folder/'reaction-budget.json').open('x') as stream:
        json.dump(result, stream, indent=2); stream.write('\n')
    print(json.dumps(cases, indent=2))


if __name__ == '__main__':
    run(sys.argv[1])
