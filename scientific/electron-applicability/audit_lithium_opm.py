"""Inventory the published OPM workbook without admitting a collision model."""
import csv
from decimal import Decimal
import hashlib
import json
import math
from pathlib import Path
import re
import sys
import zipfile
import openpyxl

HEADER = ('Energy (eV)', 'ICS (a_0^2)', 'MTCS (a_0^2)', 'VCS (a_0^2)', 'ABSCS (a_0^2)', 'TCS (a_0^2)')
SHEETS = {f'{projectile}-{target}' for projectile in ('electron', 'positron') for target in ('Li', 'Be', 'B', 'Ti', 'W')}
MEMBER = 'atoms-3557802-supplementary.xlsx'
BOHR_M = 5.29177210544e-11
sha = lambda p: hashlib.sha256(Path(p).read_bytes()).hexdigest()


def check_rows(rows):
    """Keep the physical total identity separate from the published column sum."""
    if not rows:
        raise ValueError('Missing scattering rows.')
    previous = 0.
    physical_failures, five_column_matches, moment_failures = [], [], []
    for index, row in enumerate(rows, start=2):
        if len(row) != 6 or any(isinstance(v, bool) or not isinstance(v, (int, float))
                                or not math.isfinite(v) for v in row):
            raise ValueError('Require six finite numeric source values.')
        energy, elastic, momentum, viscosity, absorption, total = row
        if energy <= previous or min(row[1:]) < 0 or elastic <= 0 or momentum <= 0:
            raise ValueError('Require ordered positive energy and elastic response.')
        previous = energy
        d = list(map(lambda value: Decimal(str(value)), row))
        residual = d[5]-d[1]-d[4]
        if abs(residual) > Decimal('0.000015'):
            physical_failures.append(index)
        if abs(d[5]-sum(d[1:5])) <= Decimal('0.000025'):
            five_column_matches.append(index)
        # Equation 27 uses 3*pi, so its upper bound is 1.5 times ICS.
        if d[2] > 2*d[1]+Decimal('0.000015') or d[3] > Decimal('1.5')*d[1]+Decimal('0.000015'):
            moment_failures.append(index)
    return dict(rows=len(rows), rangeEV=[rows[0][0], rows[-1][0]],
                physicalTotalFailures=physical_failures, sumFourMomentsMatches=five_column_matches,
                elasticMomentBoundFailures=moment_failures)


def read_workbook(path):
    workbook = openpyxl.load_workbook(path, read_only=True, data_only=False)
    try:
        if len(workbook.sheetnames) != len(SHEETS) or set(workbook.sheetnames) != SHEETS:
            raise ValueError('Stale or incomplete projectile/target sheet set.')
        tables, checks = {}, {}
        for sheet in workbook:
            iterator = sheet.iter_rows(values_only=True)
            if tuple(next(iterator)) != HEADER:
                raise ValueError('Scattering header or units differ: '+sheet.title)
            rows = list(iterator)
            checks[sheet.title] = check_rows(rows)
            tables[sheet.title] = rows
        return tables, checks
    finally:
        workbook.close()


def compare_exact_nodes(candidate, retained):
    """Compare only matching energies; do not splice, interpolate, or select a source."""
    old = dict(retained)
    if len(old) != len(retained):
        raise ValueError('Duplicate retained collision energy.')
    comparisons = []
    for row in candidate:
        energy, _, momentum, *_ = row
        if energy in old:
            if not math.isfinite(old[energy]) or old[energy] <= 0:
                raise ValueError('Invalid retained cross section.')
            comparisons.append(dict(energyEV=energy, candidateToRetained=momentum*BOHR_M**2/old[energy]))
    if not comparisons:
        raise ValueError('No exact overlap energies.')
    return comparisons


def retained_table(directory):
    """Check the retained extraction without importing its solver dependencies."""
    inventory = json.loads((directory/'inventory.json').read_text())
    record = next(item for item in inventory['records'] if item['channel'] == 'momentum_transfer')
    raw = directory/'momentum_transfer.html'
    if sha(raw) != record['sha256']:
        raise ValueError('Changed retained collision response.')
    extracted = [(float(a), float(b)*1e-4) for a, b in re.findall(
        r'<TR><TD ALIGN=RIGHT>\s*([\deE+.-]+)<TD><TD><TD ALIGN=RIGHT>\s*([\deE+.-]+)', raw.read_text())]
    with (directory/'momentum_transfer.csv').open() as stream:
        reader = csv.reader(stream)
        if next(reader) != ['energy_ev', 'cross_section_m2']:
            raise ValueError('Stale retained collision schema.')
        rows = [tuple(map(float, row)) for row in reader]
    if rows != extracted or len(rows) != record['points'] or [rows[0][0], rows[-1][0]] != [.05, 15.]:
        raise ValueError('Retained conversion differs from the raw source.')
    return rows


def inventory(source, elastic, output):
    if output.exists():
        raise FileExistsError(output)
    retrieval = json.loads((source/'retrieval.json').read_text())
    if retrieval['url'] != 'https://www.mdpi.com/article/10.3390/atoms13050037/s1' or sha(source/'supplement.bin') != retrieval['sha256']:
        raise ValueError('Changed source supplement identity.')
    with zipfile.ZipFile(source/'supplement.bin') as archive:
        if archive.namelist() != [MEMBER] or archive.read(MEMBER) != (source/MEMBER).read_bytes():
            raise ValueError('Workbook differs from the source archive.')
    tables, checks = read_workbook(source/MEMBER)
    retained = retained_table(elastic)
    overlap = compare_exact_nodes(tables['electron-Li'], retained)
    record = dict(status='INVENTORIED_NOT_ADMITTED', qualified=False, appIntegrationAllowed=False,
        sourceDOI='10.3390/atoms13050037', sourceURL=retrieval['url'],
        sourceKind='optical-potential calculation, not measurement',
        openpyxlVersion=openpyxl.__version__, bohrRadiusM=BOHR_M,
        bohrRadiusSource='https://physics.nist.gov/cuu/pdf/RevModPhys.97.025002.pdf',
        checks=checks, exactNodeOverlap=overlap,
        totalColumnAdmitted=False, momentumTransferAdmitted=False,
        reason='Total definition conflict; incomplete collision set, low-energy coverage, and independent applicability review remain open.',
        inputSHA256={str(p): sha(p) for p in [Path(__file__), source/'retrieval.json', source/'supplement.bin', source/MEMBER,
            elastic/'inventory.json', elastic/'momentum_transfer.html', elastic/'momentum_transfer.csv']})
    output.mkdir()
    candidate = output/'candidate-electron-Li-momentum-transfer.csv'
    with candidate.open('x') as stream:
        writer = csv.writer(stream); writer.writerow(['energy_ev', 'cross_section_m2'])
        writer.writerows((row[0], row[2]*BOHR_M**2) for row in tables['electron-Li'])
    record['candidateSHA256'] = sha(candidate)
    (output/'inventory.json').write_text(json.dumps(record, indent=2)+'\n')
    print(json.dumps(dict(status=record['status'], sheets=len(checks), rows=sum(c['rows'] for c in checks.values()),
        electronLithiumRows=checks['electron-Li']['rows'], exactOverlapNodes=len(overlap),
        physicalTotalFailures=sum(len(c['physicalTotalFailures']) for c in checks.values()),
        fourMomentSumMatches=sum(len(c['sumFourMomentsMatches']) for c in checks.values()))))


if __name__ == '__main__':
    if len(sys.argv) != 4:
        raise SystemExit('Supply source, retained elastic, and new private inventory directories.')
    inventory(*(Path(p).resolve() for p in sys.argv[1:]))
