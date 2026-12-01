"""Keep absolute reaction rates separate from radioactive products and heat."""
import json
from pathlib import Path
import sys
import numpy as np
from activation_response_closure import sha, verify, SCORES


def run(folder):
    folder = Path(folder).resolve()
    campaign = json.loads((folder/'campaign.json').read_text())
    audit = json.loads((folder/'audit.json').read_text())
    if audit['status'] != 'NUMERICAL_PASS_PHYSICAL_LIMIT':
        raise ValueError('Require admitted numerical response checks.')
    verify(campaign['dependencies']); verify(audit['sha256'])
    paths = [Path(__file__), folder/'campaign.json', folder/'audit.json']
    cases = []
    for row in campaign['runs']:
        if row['depth'] != 32 or row['mode'] != 'windows':
            continue
        path = Path(row['path']); paths.append(path)
        if sha(path) != row['sha256']:
            raise ValueError('Changed reaction-rate record.')
        data = json.loads(path.read_text())
        volume = np.asarray(data['volumesCM3'])
        rates = np.asarray(data['direct'])*volume[..., None]
        errors = np.asarray(data['directSE'])*volume[..., None]
        regions = []
        for material, selection in (('film', slice(0, 32)), ('backing', slice(32, 64))):
            for index, score in enumerate(SCORES[1:], 1):
                rate = float(rates[:, selection, index].sum())
                regions.append(dict(material=material, score=score, ratePerS=rate,
                    conservativeSEPerS=float(errors[:, selection, index].sum()),
                    unitYieldSaturationWattsPerDepositedMeV=rate*1.602176634e-13))
        cases.append(dict(backing=row['backing'], seed=row['seed'], batches=data['batches'], regions=regions))
    if len(cases) != 4:
        raise ValueError('Require both fine-depth seeds for each backing.')
    result = dict(qualified=False, appIntegrationAllowed=False, posthoc=True, cases=cases,
        scope='Initial-material rates only. The power coefficient assumes one radioactive product per event and saturated activity. It is not a heat estimate or bound. Initial activity, branches, daughters, depletion and energy deposition remain unresolved.',
        sha256={str(p.resolve()): sha(p) for p in paths})
    with (folder/'reaction-budget.json').open('x') as stream:
        json.dump(result, stream, indent=2); stream.write('\n')
    print(json.dumps(cases, indent=2))


if __name__ == '__main__':
    run(sys.argv[1])
