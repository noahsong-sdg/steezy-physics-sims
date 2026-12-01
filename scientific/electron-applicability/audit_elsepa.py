"""Check native ELSEPA identities and same-method reproduction."""
import hashlib
import json
import math
from pathlib import Path
import re
import sys
import zipfile

ARCHIVE_SHA = '1066d4d4a008d4e65c087f1bdf5e348e5c0a8b2d0dc088748f403ea9fdbaa7e5'
ENERGIES = [5, 10, 15, 20, 100, 300, 1000]
LABELS = ['Total elastic', '1st transport', '2nd transport', 'Absorption', 'Grand total']
sha = lambda path: hashlib.sha256(Path(path).read_bytes()).hexdigest()


def read_dcs(path, energy, atomic_number, absorption_mode=None):
    text = Path(path).read_text()
    match = re.search(r'# Kinetic energy =\s*([\d.E+-]+) eV', text)
    if not match or float(match[1]) != energy:
        raise ValueError('Wrong or missing native energy.')
    if f'Z = {atomic_number:3d},' not in text or '# Projectile: electron' not in text:
        raise ValueError('Wrong native target or projectile.')
    if absorption_mode is not None:
        label = {1:'LDA-I', 2:'LDA-II'}[absorption_mode]
        if f'# {label} absorption potential' not in text:
            raise ValueError('Wrong native absorption model.')
    values = []
    for label in LABELS:
        pattern = re.escape(label)+r' cross section =\s*([\d.E+-]+) cm\*\*2 =\s*([\d.E+-]+) a0\*\*2'
        matches = re.findall(pattern, text)
        if len(matches) != 1:
            raise ValueError('Missing or duplicate cross section: '+label)
        value = float(matches[0][1])
        if not math.isfinite(value) or value < 0:
            raise ValueError('Invalid native cross section.')
        values.append(value)
    tolerance = 1.5e-5*max(1., values[4])
    if values[0] <= 0 or values[1] <= 0 or values[1] > 2*values[0]+tolerance or values[2] > 1.5*values[0]+tolerance:
        raise ValueError('Invalid native elastic moments.')
    return values


def total_check(values):
    allowance = 1.5e-5*max(1., values[4])
    residual = abs(values[4]-values[0]-values[3])
    return dict(residual=residual, allowance=allowance, printedPrecisionPass=residual <= allowance)


def compare(candidate, native):
    if len(candidate) != 4 or len(native) != 5:
        raise ValueError('Wrong channel count.')
    rows = []
    for label, reference, value in zip(LABELS, candidate, native):
        if not all(math.isfinite(v) and v >= 0 for v in (reference, value)):
            raise ValueError('Invalid comparison value.')
        allowance = max(.001*reference, .000015)
        rows.append(dict(channel=label, candidate=reference, native=value,
                         absoluteDifference=abs(value-reference), allowance=allowance,
                         reproductionPass=abs(value-reference) <= allowance))
    return rows


def audit(root, candidate_root, output):
    from audit_lithium_opm import read_workbook
    if output.exists():
        raise ValueError('Preserve the previous audit output.')
    source = root/'source/elsepa-2020'
    archive = root/'elsepa-2020.zip'
    if archive.stat().st_size != 1658774 or sha(archive) != ARCHIVE_SHA:
        raise ValueError('Changed vendor archive.')
    hashes = {}
    with zipfile.ZipFile(archive) as package:
        for member in package.infolist():
            if member.is_dir():
                continue
            relative = Path(member.filename)
            if relative.is_absolute() or '..' in relative.parts:
                raise ValueError('Unsafe vendor member.')
            local = root/'source'/relative
            if local.read_bytes() != package.read(member):
                raise ValueError('Changed extracted vendor file: '+str(relative))
            hashes[str(relative)] = sha(local)
    workbook = candidate_root/'atoms-3557802-supplementary.xlsx'
    if sha(workbook) != '5cadf13c80824b2495db82e79a8770e89a02b015a2b222b4ad123d6d811faa62':
        raise ValueError('Changed candidate workbook.')
    tables, _ = read_workbook(workbook)
    candidate = {row[0]: row[1:5] for row in tables['electron-Li']}
    supplied = read_dcs(source/'test-run-output/dcs_1p000e03.dat', 1000, 80)
    actual = read_dcs(root/'vendor-control/dcs_1p000e03.dat', 1000, 80)
    control = [abs(a-b)/b <= .00002 for a,b in zip(actual,supplied)]
    if not all(control):
        raise ValueError('Vendor integrated reference failed.')
    records, run_hashes = [], {}
    for mode in (1,2):
        run = root/f'lithium-mabs-{mode}'
        execution = json.loads((run/'execution.json').read_text())
        if mode == 1:
            if execution != dict(status='TIMEOUT', returncode=None, timeoutSeconds=300,
                                 completedEnergiesEV=ENERGIES[:-1], incompleteEnergiesEV=[1000]):
                raise ValueError('Changed original interrupted-run record.')
            resumed = root/'lithium-mabs-1-resume'
            completion = json.loads((resumed/'execution.json').read_text())
        else:
            resumed = None
            completion = execution
        if completion['status'] != 'TERMINAL' or completion['returncode'] != 0:
            raise ValueError('Native completion is not successful.')
        settings = [('IZ',3),('MNUCL',3),('NELEC',3),('MELEC',4),('MUFFIN',0),('IELEC',-1),
                    ('MEXCH',1),('MCPOL',2),('VPOLA','2.43E-23'),('VPOLB',-1),('MABS',mode),
                    ('VABSA',2),('VABSD',1.85),('IHEF',0)]
        deck = ''.join(f'{key:<6}  {value}\n' for key,value in settings)
        deck += ''.join(f'EV      {energy}\n' for energy in ENERGIES)
        if (run/'input.in').read_text() != deck:
            raise ValueError('Changed lithium input deck.')
        if resumed and (resumed/'input.in').read_text() != deck.split('EV')[0]+'EV      1000\n':
            raise ValueError('Changed resumed lithium input deck.')
        for energy in ENERGIES:
            directory = resumed if mode == 1 and energy == 1000 else run
            name = 'dcs_'+f'{energy:.3e}'.replace('.', 'p').replace('+', '')+'.dat'
            native = read_dcs(directory/name, energy, 3, mode)
            records.append(dict(mode=mode, energyEV=energy, nativeTotal=total_check(native),
                                comparisons=compare(candidate[energy],native)))
        run_hashes[str(mode)] = {p.name:sha(p) for p in sorted(run.iterdir()) if p.is_file()}
        if resumed:
            run_hashes['1-resume'] = {p.name:sha(p) for p in sorted(resumed.iterdir()) if p.is_file()}
    build = json.loads((root/'build.json').read_text())
    if build['executableSHA256'] != sha(source/'elscata'):
        raise ValueError('Changed native executable.')
    report = dict(build=build, schemaVersion=1, decision='SAME_METHOD_REPRODUCTION_ONLY_NOT_ADMITTED',
                  archiveSHA256=sha(archive), sourceHashes=hashes, candidateSHA256=sha(workbook),
                  executableSHA256=sha(source/'elscata'), vendorControlPass=control,
                  vendorNativeTotal=total_check(actual),
                  protocolSHA256=sha(Path(__file__).resolve().parents[2]/
                      'docs/reviews/graduate-lithium-elsepa-20261130/PROTOCOL.md'),
                  runHashes=run_hashes, comparisons=records)
    output.write_text(json.dumps(report,indent=2)+'\n')
    return report


if __name__ == '__main__':
    result = audit(*(Path(value) for value in sys.argv[1:]))
    print(json.dumps(dict(vendorChecks=sum(result['vendorControlPass']), cases=len(result['comparisons']),
                         matchingChannels=sum(c['reproductionPass'] for row in result['comparisons']
                                              for c in row['comparisons']))))
