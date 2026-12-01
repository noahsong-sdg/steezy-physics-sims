"""Locate source sign failures relative to declared excitation thresholds."""
import hashlib
import json
from pathlib import Path
import re
import sys
import numpy as np


def domain(energy, sigma, threshold):
    energy, sigma = np.asarray(energy), np.asarray(sigma)
    if (energy.ndim != 1 or len(energy) < 1 or sigma.shape != energy.shape
            or not np.isfinite(energy).all() or not np.isfinite(sigma).all()
            or np.any(energy <= 0) or np.any(np.diff(energy) <= 0)
            or not np.isfinite(threshold) or threshold <= 0):
        raise ValueError('Require finite ordered energies, finite cross sections, and a positive threshold.')
    inside = energy >= threshold
    if not inside.any(): raise ValueError('No source point reaches the excitation threshold.')
    first = float(energy[inside][0])
    return dict(thresholdEV=threshold, belowThresholdPoints=int((~inside).sum()),
        inDomainPoints=int(inside.sum()), negativeBelowThreshold=int(((sigma < 0) & ~inside).sum()),
        negativeInDomain=int(((sigma < 0) & inside).sum()), firstInDomainEV=first,
        unsampledThresholdIntervalEV=first-threshold, domainSignPassed=bool(np.all(sigma[inside] >= 0)))


if __name__ == '__main__':
    source, output = map(Path, sys.argv[1:])
    base = Path('docs/reviews/graduate-lithium-nifs-20261130')
    digest = lambda p: hashlib.sha256(p.read_bytes()).hexdigest()
    original = json.loads((base/'all-states-summary.json').read_text())
    if digest(source) != original['sourceSHA256']: raise ValueError('Changed all-state source.')
    cases = []
    for chunk in re.split(r'Data Number \d+\s*<br>', source.read_text())[1:]:
        if 'Schweinzer, J. et al.' not in chunk.split('<table>', 1)[0]: continue
        number = int(re.search(r'Record No=(\d+)', chunk)[1])
        threshold = float(re.search(r'Transition Energy \(eV\) = ([\deE+.-]+)', chunk)[1])
        rows = re.findall(r'<tr>((?:<td align="right">[^<]+</td>){4})</tr>', chunk)
        values = np.array([[float(v) for v in re.findall(r'<td align="right">([^<]+)</td>', row)] for row in rows])
        if values.shape != (int(re.search(r'NDP = (\d+)', chunk)[1]), 4): raise ValueError('Changed source row count.')
        result = domain(values[:, 0], values[:, 1], threshold)
        cases.append(dict(recordNo=number, **result))
    if {r['recordNo'] for r in cases} != set(original['validSchweinzerRecordNumbers']) | {232053}:
        raise ValueError('Changed selected source-record coverage.')
    summary = dict(recordCount=len(cases), passingDomainSignChecks=sum(r['domainSignPassed'] for r in cases), cases=cases,
        sourceSHA256=digest(source), runnerSHA256=digest(Path(__file__)), protocolSHA256=digest(base/'THRESHOLD-PROTOCOL.md'),
        originalInventorySHA256=digest(base/'all-states-summary.json'), originalFailureRetained=True,
        crossSectionsChanged=False, ratesIntegrated=False, completeSetAdmitted=False, appIntegrationAllowed=False)
    output.write_text(json.dumps(summary, indent=2)+'\n')
    print(json.dumps(dict(recordCount=len(cases), passingDomainSignChecks=summary['passingDomainSignChecks'], negativeBelowThreshold=sum(r['negativeBelowThreshold'] for r in cases), negativeInDomain=sum(r['negativeInDomain'] for r in cases))))
