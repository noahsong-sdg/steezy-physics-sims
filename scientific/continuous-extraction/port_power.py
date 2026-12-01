"""Conditional port accounting on retained separator trajectories; no discharge solve."""
import csv
import hashlib
import itertools
import json
import math
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
SOURCE = ROOT / 'output/graduate-decision-closure-20261130/separator.csv'
OUT = ROOT / 'output/graduate-separator-port-20261130'
KEYS = ['tau_s', 'wall_strength', 'cells', 'steps', 'fraction', 'collision_hz',
        'conductivity_s_m', 'lifetime_s']
REQUIRED = KEYS + ['birth_w', 'slip_w', 'supply_w', 'partial_input_w']


def load(path):
    expected = set(itertools.product(
        (.05, .5, 5.), (0., .1, 1., 10.),
        ((32., 2048.), (64., 2048.), (128., 512.), (128., 1024.), (128., 2048.)),
        (.005, .01, .02), (5000., 10000., 20000.), (.5, 1., 2.), (.01, .1, 1.)))
    expected = {a[:2] + a[2] + a[3:] for a in expected}
    rows = []
    seen = set()
    with path.open() as stream:
        reader = csv.DictReader(stream)
        if not set(REQUIRED).issubset(reader.fieldnames or []):
            raise ValueError('Missing charge-trajectory schema.')
        for item in reader:
            row = {k: float(v) for k, v in item.items()}
            key = tuple(row[k] for k in KEYS)
            if not all(math.isfinite(v) for v in row.values()) or key not in expected or key in seen:
                raise ValueError('Invalid or duplicate charge trajectory.')
            if row['supply_w'] <= 0 or row['slip_w'] < 0:
                raise ValueError('Invalid retained dissipative powers.')
            seen.add(key)
            rows.append(row)
    if seen != expected:
        raise ValueError('Incomplete charge campaign.')
    return rows


def account(row):
    q, slip, port, birth = (row[k] for k in ('supply_w', 'slip_w', 'partial_input_w', 'birth_w'))
    neutral = port - q - slip
    residual = math.fsum((port, -neutral, -slip))
    error = abs(residual - q)
    if error > max(1e-14, 1e-12 * max(abs(port), abs(neutral), slip, q)):
        raise ValueError('Port subtraction does not close.')
    return dict(neutral_w=neutral, port_w=port, residual_w=residual,
                electron_gap_w=birth-q, generous_gap_w=birth-q-slip,
                production_only_possible=birth >= 0,
                naive_terminal_pass=birth >= 0 and birth <= port,
                generous_not_excluded=birth >= 0 and birth <= q+slip)


def run():
    rows = load(SOURCE)
    results = [dict(**{k: r[k] for k in KEYS}, **account(r)) for r in rows]
    finest = [r for r in results if r['cells'] == 128 and r['steps'] == 2048]
    summary = dict(status='CONDITIONAL_PORT_ACCOUNT_ONLY', rows=len(results), finest_rows=len(finest),
                   incompatible_births=sum(not r['production_only_possible'] for r in finest),
                   naive_terminal_passes=sum(r['naive_terminal_pass'] for r in finest),
                   generous_not_excluded=sum(r['generous_not_excluded'] for r in finest),
                   strict_not_excluded=sum(r['production_only_possible'] and r['electron_gap_w'] <= 0 for r in finest),
                   scope='Prescribed trajectories; no measured port, discharge closure, or operating-point admission.')
    paths = [SOURCE, Path(__file__), ROOT/'docs/requirements/studies/S-01-RESEARCH.md']
    summary['sha256'] = {str(p.relative_to(ROOT)): hashlib.sha256(p.read_bytes()).hexdigest() for p in paths}
    OUT.mkdir(parents=True, exist_ok=False)
    with (OUT/'ports.csv').open('w') as stream:
        writer = csv.DictWriter(stream, fieldnames=list(results[0]), lineterminator='\n')
        writer.writeheader()
        writer.writerows(results)
    summary['sha256']['ports.csv'] = hashlib.sha256((OUT/'ports.csv').read_bytes()).hexdigest()
    (OUT/'evidence.json').write_text(json.dumps(summary, indent=2)+'\n')
    print(json.dumps(summary, indent=2))


if __name__ == '__main__':
    run()
