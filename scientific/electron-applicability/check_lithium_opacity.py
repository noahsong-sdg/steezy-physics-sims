"""Check public resonance absorption and retain restricted comparisons privately."""
import argparse
import hashlib
import json
from pathlib import Path
import subprocess

import numpy as np
from scipy.constants import Boltzmann, atomic_mass, c
from scipy.integrate import quad

from check_lithium_populations import load_source, number, SOURCE_SHA

NIST_URL = 'https://physics.nist.gov/PhysRefData/Handbook/Tables/lithiumtable3.htm'
COMPONENTS = [(14903.957, 4., 3.69e7), (14903.622, 2., 3.69e7)]


def native(executable, a, lower, upper, wave_cm, temperature, mass):
    values = [a, lower, upper, wave_cm, temperature, mass]
    result = subprocess.run([str(executable)], input=' '.join(f'{v:.17e}' for v in values)+'\n',
                            text=True, capture_output=True, check=True)
    headers, values = result.stdout.splitlines()
    return dict(zip(headers.split(','), map(float, values.split(','))))


def campaign(executable, source, private):
    rows = []
    norm, error = quad(lambda x: np.exp(-x*x)/np.sqrt(np.pi), -np.inf, np.inf, epsabs=1e-14, epsrel=1e-13)
    for wave_cm, upper, a in COMPONENTS:
        wavelength = 1/(100*wave_cm)
        for temperature in (300., 1000., 3000.):
            result = native(executable, a, 2., upper, wave_cm, temperature, 7*atomic_mass)
            rounded_f = a*1.49919e-16*(upper/2)*(wavelength*1e10)**2
            doppler = np.sqrt(2*Boltzmann*temperature/(7*atomic_mass))/wavelength
            # Einstein expression cancels the charge, electron mass, and permittivity.
            area = a*wavelength**2*(upper/2)/(8*np.pi)
            reference = area/(np.sqrt(np.pi)*doppler)
            row = dict(upper_weight=upper, wavenumber_cm_inverse=wave_cm, temperature_k=temperature,
                       **result, oscillator_error=abs(result['oscillator_strength']/rounded_f-1),
                       sigma_error=abs(result['sigma0_m2']/reference-1))
            row['passed'] = bool(row['oscillator_error'] <= 1e-5 and row['sigma_error'] <= 1e-10
                                 and abs(norm-1) <= 1e-12 and error <= 1e-12)
            rows.append(row)
    columns = []
    for temperature in (300., 1000., 3000.):
        selected = [r for r in rows if r['temperature_k'] == temperature]
        columns.append(dict(temperature_k=temperature, conservative_doublet_column_tau_point1_m2_inverse=0.1/sum(r['sigma0_m2'] for r in selected)))
    base = native(executable, 3.69e7, 2., 4., 14903.957, 1000., 7*atomic_mass)['sigma0_m2']
    altered = dict(temperature=(3.69e7,2.,4.,14903.957,4000.,7*atomic_mass),
                   mass=(3.69e7,2.,4.,14903.957,1000.,28*atomic_mass),
                   weight=(3.69e7,4.,4.,14903.957,1000.,7*atomic_mass),
                   energy_units=(3.69e7,2.,4.,149.03957,1000.,7*atomic_mass))
    controls = {name:abs(native(executable,*args)['sigma0_m2']/base-1) > 1e-10 for name,args in altered.items()}
    levels, _, _ = load_source(source)
    lines = source.read_text().splitlines()
    end = next(i for i in range(1,len(lines)) if lines[i].strip() == '-1')
    a = None
    for line in lines[end+2:]:
        if line.strip() == '-1':
            break
        fields = line.split()
        if fields[:2] == ['2','1']:
            a = number(fields[2])
    if a is None or levels[0,0] != 2 or levels[1,0] != 6:
        raise ValueError('Resonance state identity mismatch.')
    nist_a = sum(g*a_ref for _,g,a_ref in COMPONENTS)/6
    nist_energy = sum(g*energy for energy,g,_ in COMPONENTS)/6
    comparison = dict(a_relative_difference=float(abs(a/nist_a-1)),
                      term_energy_relative_difference=float(abs((levels[1,1]-levels[0,1])/nist_energy-1)))
    comparison['passed'] = comparison['a_relative_difference'] <= 0.05 and comparison['term_energy_relative_difference'] <= 1e-3
    private.mkdir(parents=True,exist_ok=True)
    (private/'source-comparison.json').write_text(json.dumps(dict(source_a=a,source_levels=levels[:2].tolist(),**comparison),indent=2)+'\n')
    return dict(passed=all(r['passed'] for r in rows) and all(controls.values()) and comparison['passed'],
                nist_url=NIST_URL, source_sha256=SOURCE_SHA, cases=rows, doublet_column_bounds=columns,
                gaussian_normalization_error=abs(norm-1),failure_controls=controls,source_comparison=comparison,
                script_sha256=hashlib.sha256(Path(__file__).read_bytes()).hexdigest(),
                executable_sha256=hashlib.sha256(executable.read_bytes()).hexdigest(),
                physical_device_validation=False, app_integration_allowed=False)


if __name__ == '__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('executable',type=Path)
    parser.add_argument('source',type=Path)
    parser.add_argument('private_output',type=Path)
    parser.add_argument('summary',type=Path)
    args=parser.parse_args()
    result=campaign(args.executable.resolve(),args.source,args.private_output)
    args.summary.write_text(json.dumps(result,indent=2)+'\n')
    print(json.dumps(dict(passed=result['passed'],cases=len(result['cases']),source_comparison=result['source_comparison'],doublet_column_bounds=result['doublet_column_bounds']),indent=2))
    raise SystemExit(0 if result['passed'] else 1)
