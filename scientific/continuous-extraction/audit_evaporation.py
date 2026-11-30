"""Check formula implementation and retain disagreement with published calculations."""
import csv
import hashlib
import json
import math
from pathlib import Path
import tempfile

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'output/graduate-evaporation-reference-20261130'
HEADER = 'temperature_k,factor,saturation_pa,mass_flux_kg_m2_s,areal_g_cm2_day,published_g_cm2_day,relative_difference,implied_published_pressure_pa'.split(',')
PUBLISHED = {523.: .0373e-3, 574.: .806e-3}


def load(path):
    with path.open() as stream:
        reader = csv.DictReader(stream)
        if reader.fieldnames != HEADER:
            raise ValueError('Evaporation schema mismatch.')
        rows = {}
        for item in reader:
            row = {key: float(item[key]) for key in HEADER}
            t = row['temperature_k']
            if any(not math.isfinite(value) for value in row.values()):
                raise ValueError('Nonfinite evaporation value.')
            if t not in PUBLISHED or t in rows or row['factor'] != 1.66 or row['published_g_cm2_day'] != PUBLISHED[t]:
                raise ValueError('Duplicate or undeclared comparison input.')
            rows[t] = row
    if set(rows) != set(PUBLISHED):
        raise ValueError('Incomplete comparison.')
    return rows


def audit():
    rows = load(OUT / 'results.csv')
    text = (OUT / 'results.csv').read_text().splitlines()
    rejected = []
    with tempfile.TemporaryDirectory() as directory:
        bad = text[1].split(',')
        bad[HEADER.index('mass_flux_kg_m2_s')] = 'nan'
        cases = {'stale_schema': ['temperature,flux', '523,1'], 'duplicate': text + [text[1]],
                 'missing': text[:-1], 'nonfinite': [text[0], ','.join(bad), *text[2:]]}
        for name, lines in cases.items():
            path = Path(directory) / name
            path.write_text('\n'.join(lines) + '\n')
            try:
                load(path)
            except ValueError:
                rejected.append(name)
            else:
                raise AssertionError(name)
    maximum = 0.
    for t, row in rows.items():
        log_pressure = math.log(10) * (9.98831 - 7918.984 / (t - 9.52))
        log_flux = math.log(1.66) + log_pressure + .5 * (math.log(.006941) - math.log(2 * math.pi * 8.31446261815324 * t))
        pressure, flux = math.exp(log_pressure), math.exp(log_flux)
        rate = flux * 8640
        expected = {'saturation_pa': pressure, 'mass_flux_kg_m2_s': flux, 'areal_g_cm2_day': rate,
                    'relative_difference': (rate-PUBLISHED[t])/PUBLISHED[t],
                    'implied_published_pressure_pa': pressure * PUBLISHED[t]/rate}
        for name, value in expected.items():
            maximum = max(maximum, abs(row[name]-value)/max(abs(value), 1e-300))
    assert maximum < 1e-12
    # Areas in square centimetres; 365 days and the stated availability are explicit conventions.
    hot_area, cold_area, days, availability = 598., 442., 365., .7
    table_annual = days * availability * (PUBLISHED[574.] * hot_area + PUBLISHED[523.] * cold_area)
    nist_annual = days * availability * (rows[574.]['areal_g_cm2_day'] * hot_area + rows[523.]['areal_g_cm2_day'] * cold_area)
    annual = {'hot_area_cm2': hot_area, 'cold_area_cm2': cold_area, 'days_per_year': days,
              'availability': availability, 'published_annual_g': 76.7,
              'integrated_published_areal_rates_g': table_annual,
              'integrated_nist_areal_rates_g': nist_annual,
              'published_areal_integral_divided_by_1_66_g': table_annual / 1.66,
              'interpretation': 'Arithmetic inconsistency retained. Division by 1.66 nearly reproduces the annual total; author intent is unestablished.'}
    paths = ['scientific/continuous-extraction/evaporation.rs', 'scientific/continuous-extraction/applicability.rs',
             'scientific/continuous-extraction/audit_evaporation.py', 'docs/requirements/studies/S-01-EVAPORATION-REFERENCE.md',
             'output/graduate-evaporation-reference-20261130/results.csv']
    report = {'numerical_formula_check': 'PASS', 'physical_acceptance': 'OPEN',
              'comparison_kind': 'Published calculation; not experimental validation.',
              'max_relative_formula_error': maximum, 'rejected_inputs': rejected,
              'rows': list(rows.values()), 'annual_consistency': annual,
              'sha256': {p: hashlib.sha256((ROOT/p).read_bytes()).hexdigest() for p in paths}}
    (OUT/'evidence.json').write_text(json.dumps(report, indent=2)+'\n')
    print(json.dumps({k:v for k,v in report.items() if k != 'sha256'}, indent=2))


if __name__ == '__main__':
    audit()
