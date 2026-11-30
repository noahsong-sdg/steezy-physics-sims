"""Inventory related theoretical excitation discrepancies on shared energies."""
import csv
import hashlib
import json
from pathlib import Path
import re
import sys
import numpy as np

CHANNELS = {'2p': 232033, '3s': 232034, '3p': 232035, '3d': 232036, '4s': 232037}


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def verified_ccc(directory, channel):
    inventory = json.loads((directory/'inventory.json').read_text())
    record = next(r for r in inventory['records'] if r['channel'] == channel)
    path = directory/f'{channel}.html'
    if digest(path) != record['sha256']: raise ValueError('Changed raw CCC response.')
    text = path.read_text()
    for marker in ['<H1>Li I</H1>', 'cm<SUP>2</SUP>', f'2s_dS.{channel}_', '10.1103/PhysRevA.49.1066']:
        if marker not in text: raise ValueError('Changed source conventions.')
    extracted = [(float(a), float(b)*1e-4) for a, b in re.findall(r'<TR><TD ALIGN=RIGHT>\s*([\deE+.-]+)<TD><TD><TD ALIGN=RIGHT>\s*([\deE+.-]+)', text)]
    with (directory/f'{channel}.csv').open() as stream:
        reader = csv.reader(stream)
        if next(reader) != ['energy_ev', 'cross_section_m2']: raise ValueError('Changed CCC schema.')
        table = [tuple(map(float, row)) for row in reader]
    if table != extracted or len(table) != record['points']: raise ValueError('Stale parsed CCC values.')
    values = np.array(table)
    if values.shape != (record['points'], 2) or not np.isfinite(values).all() or np.any(values <= 0) or np.any(np.diff(values[:, 0]) <= 0):
        raise ValueError('Invalid CCC numerical domain.')
    if [values[0, 0], values[-1, 0]] != record['range_ev']: raise ValueError('Changed CCC energy range.')
    return values


if __name__ == '__main__':
    ccc, nifs, output, private = map(Path, sys.argv[1:])
    base = Path('docs/reviews/graduate-lithium-nifs-20261130')
    acquisition = json.loads((base/'acquisition.json').read_text())
    if digest(nifs/'manifest.json') != acquisition['rawManifestSHA256']: raise ValueError('Changed NIFS manifest.')
    for name, expected in json.loads((nifs/'manifest.json').read_text()).items():
        if digest(nifs/name) != expected: raise ValueError('Changed NIFS artifact.')
    parsed = json.loads((nifs/'parsed.json').read_text())
    rows = []; counts = []
    identities = {'ccc-inventory': digest(ccc/'inventory.json'), 'nifs-manifest': digest(nifs/'manifest.json')}
    for channel, identifier in CHANNELS.items():
        table = verified_ccc(ccc, channel)
        record = next(r for r in parsed if r['metadata']['recordNo'] == identifier)
        meta = record['metadata']; values = np.array(record['values'])
        if not meta['strictlyIncreasing'] or not meta['transition'].startswith('Li{2s 2S --> '+channel+' '): raise ValueError('Changed NIFS state or energy order.')
        if 'Schweinzer' not in meta['author']: raise ValueError('Changed NIFS attribution.')
        count = 0
        for energy, sigma in table:
            if not values[0, 0] <= energy <= values[-1, 0]:
                rows.append(dict(channel=channel, energyEV=energy, excluded='outside NIFS energy range'))
                continue
            linear = float(np.interp(energy, values[:, 0], values[:, 1])*1e-4)
            logarithmic = float(np.interp(np.log(energy), np.log(values[:, 0]), values[:, 1])*1e-4)
            if not min(linear, logarithmic) > 0: raise ValueError('Require positive comparison rates.')
            rows.append(dict(channel=channel, energyEV=energy, cccM2=sigma, linearNifsM2=linear,
                logEnergyNifsM2=logarithmic, linearRatio=linear/sigma, logEnergyRatio=logarithmic/sigma))
            count += 1
        counts.append(dict(channel=channel, recordNo=identifier, compared=count, excluded=len(table)-count))
        for suffix in ['html', 'csv']: identities[f'{channel}.{suffix}'] = digest(ccc/f'{channel}.{suffix}')
    private.mkdir(exist_ok=False)
    (private/'results.json').write_text(json.dumps(rows, indent=2)+'\n')
    summary = dict(channels=counts, sourceSHA256=identities, privateResultSHA256=digest(private/'results.json'),
        runnerSHA256=digest(Path(__file__)), protocolSHA256=digest(base/'OVERLAP-PROTOCOL.md'),
        physicalValidation=False, sourcesMerged=False, ratesIntegrated=False, appIntegrationAllowed=False)
    output.write_text(json.dumps(summary, indent=2)+'\n')
    print(json.dumps(counts))
