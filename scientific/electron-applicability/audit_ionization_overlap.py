"""Compare retained CCC ionization with the offline Younger Rust reference.

Keep source-dependent numerical results beside the restricted input data.
No interpolation, extrapolation, rate integration, or physical acceptance occurs.
"""
import csv
import hashlib
import io
import json
import math
from pathlib import Path
import re
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[2]
HEADER = ['energy_ev', 'cross_section_m2']


def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def verified_table(directory):
    inventory = json.loads((directory / 'inventory.json').read_text())
    records = [r for r in inventory['records'] if r['channel'] == 'total_ionization']
    if len(records) != 1:
        raise ValueError('Require one retained total-ionization record.')
    record = records[0]
    raw = directory / 'total_ionization.html'
    if sha(raw) != record['sha256']:
        raise ValueError('Raw ionization response identity changed.')
    text = raw.read_text()
    if not all(marker in text for marker in (
        '<H1>Li I</H1>', 'cm<SUP>2</SUP>', '2s <SUP>2</SUP>S ->  Continuum',
        '2s_dS.tics_TICS', '10.1103/PhysRevA.49.1066',
    )):
        raise ValueError('Unexpected target, channel, units, or reference.')
    extracted = [(float(a), float(b) * 1e-4) for a, b in re.findall(
        r'<TR><TD ALIGN=RIGHT>\s*([\deE+.-]+)<TD><TD><TD ALIGN=RIGHT>\s*([\deE+.-]+)', text)]
    with (directory / 'total_ionization.csv').open() as stream:
        reader = csv.reader(stream)
        if next(reader) != HEADER:
            raise ValueError('Ionization CSV schema mismatch.')
        table = [tuple(map(float, row)) for row in reader]
    if table != extracted or len(table) != record['points'] or not table:
        raise ValueError('Parsed CSV differs from the retained raw response.')
    if [table[0][0], table[-1][0]] != record['range_ev']:
        raise ValueError('Retained energy range differs from its inventory.')
    if any(not all(math.isfinite(v) and v > 0 for v in row) for row in table):
        raise ValueError('Require positive finite energies and cross sections.')
    if any(a[0] >= b[0] for a, b in zip(table, table[1:])):
        raise ValueError('Require strictly increasing energies.')
    # This comparison excludes the inner-shell channel and uses its retained overlap only.
    if table[0][0] < 6 or table[-1][0] > 15:
        raise ValueError('Outside the declared 6–15 eV comparison window.')
    return table


def reference(energy):
    u = energy / 5.393
    v = 1 - 1 / u
    return (251 * v - 121 * v * v + 11.1 * math.log(u)
            - 157 * math.log(u) / u) / energy * 1e-20


def compare(table, text):
    reader = csv.DictReader(io.StringIO(text))
    if reader.fieldnames != ['energy_ev', 'sigma_2s_m2', 'sigma_1s_m2']:
        raise ValueError('Younger output schema mismatch.')
    native = [tuple(float(row[key]) for key in reader.fieldnames) for row in reader]
    if len(native) != len(table):
        raise ValueError('Younger output row count mismatch.')
    rows = []
    for (energy, ccc), (actual_energy, two_s, one_s) in zip(table, native):
        if actual_energy != energy or not math.isfinite(two_s) or two_s <= 0 or one_s != 0:
            raise ValueError('Unexpected energy or subshell output.')
        if not math.isclose(two_s, reference(energy), rel_tol=1e-12, abs_tol=0):
            raise ValueError('Rust fit differs from the independently evaluated equation.')
        rows.append(dict(energy_ev=energy, ccc_m2=ccc, younger_2s_m2=two_s,
                         younger_to_ccc=two_s / ccc,
                         below_paper_10ev_caveat=energy < 10))
    return rows


def audit(directory, binary):
    table = verified_table(directory)
    text = subprocess.check_output([str(binary), *(str(row[0]) for row in table)], text=True)
    rows = compare(table, text)
    source_paths = [directory / name for name in (
        'inventory.json', 'total_ionization.html', 'total_ionization.csv')]
    source_paths += [Path(__file__), ROOT / 'scientific/electron-applicability/lithium_ionization.rs', binary]
    result = dict(status='numerical-comparison-complete', physicalAcceptance='not-assessed',
                  appIntegrationAllowed=False, interpolation=False, extrapolation=False,
                  comparison='Two theoretical ground-state ionization sources; no experimental uncertainty inferred.',
                  rows=rows, inputSHA256={str(p): sha(p) for p in source_paths})
    target = directory / 'ionization-overlap-evidence.json'
    with target.open('x') as stream:
        json.dump(result, stream, indent=2, allow_nan=False)
        stream.write('\n')
    print(f'Compared {len(rows)} native energies; numerical evidence retained beside restricted source data.')


if __name__ == '__main__':
    audit(Path(sys.argv[1]).resolve(), Path(sys.argv[2]).resolve())
