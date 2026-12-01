"""Inventory retained NIFS records without publishing cross-section values."""
import hashlib
import html
import json
from pathlib import Path
import re
import sys
import numpy as np


def records(text):
    chunks = re.split(r'Data Number \d+\s*<br>', text)[1:]
    if not chunks: raise ValueError('No NIFS numerical records.')
    found = []
    for chunk in chunks:
        number = int(re.search(r'Record No=(\d+)', chunk)[1])
        count = int(re.search(r'NDP = (\d+)', chunk)[1])
        if 'X = Electron energy (eV)' not in chunk or 'Y = Cross section (cm<sup>2</sup>)' not in chunk:
            raise ValueError('Unrecognized source units.')
        rows = re.findall(r'<tr>((?:<td align="right">[^<]+</td>){4})</tr>', chunk)
        values = np.array([[float(v) for v in re.findall(r'<td align="right">([^<]+)</td>', row)] for row in rows])
        if values.shape != (count, 4) or not np.isfinite(values).all() or np.any(values < 0) or np.any(values[:, 0] <= 0):
            raise ValueError('Invalid numerical record.')
        heading = chunk.split('<table>', 1)[0]
        plain = html.unescape(re.sub('<[^>]+>', '', heading))
        lines = [line.strip() for line in plain.splitlines() if line.strip()]
        found.append((dict(recordNo=number, transition=lines[1], author=lines[2], citation=lines[3], pointCount=count,
            minimumEnergyEV=float(values[:, 0].min()), maximumEnergyEV=float(values[:, 0].max()),
            strictlyIncreasing=bool(np.all(np.diff(values[:, 0]) > 0)),
            hasNonzeroErrorColumns=bool(np.any(values[:, 2:] != 0))), values.tolist()))
    if len({r[0]['recordNo'] for r in found}) != len(found): raise ValueError('Duplicate record identifier.')
    return found


if __name__ == '__main__':
    source, output, private_output = map(Path, sys.argv[1:])
    parsed = records(source.read_text())
    private_output.write_text(json.dumps([dict(metadata=meta, values=values) for meta, values in parsed], indent=2)+'\n')
    digest = lambda p: hashlib.sha256(p.read_bytes()).hexdigest()
    summary = dict(sourceSHA256=digest(source), sourceBytes=source.stat().st_size, parserSHA256=digest(Path(__file__)),
        privateParsedSHA256=digest(private_output), recordCount=len(parsed), pointCount=sum(meta['pointCount'] for meta, _ in parsed),
        records=[meta for meta, _ in parsed], crossSectionUnit='cm2', energyUnit='eV',
        missingErrorBarsAreZero=True, redistributionPermissionVerified=False, physicalValidation=False, appIntegrationAllowed=False)
    output.write_text(json.dumps(summary, indent=2)+'\n')
    print(json.dumps({k: summary[k] for k in ['recordCount', 'pointCount']}))
