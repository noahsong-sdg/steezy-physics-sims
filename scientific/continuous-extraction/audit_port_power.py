"""Independent decimal replay from the original neutral power ledger."""
import csv
from decimal import Decimal as D, localcontext
import hashlib
import json
import math
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT/'output/graduate-separator-port-20261130'


def read(path):
    with path.open() as stream:
        return list(csv.DictReader(stream))


def audit():
    evidence = json.loads((OUT/'evidence.json').read_text())
    for name, digest in evidence['sha256'].items():
        path = OUT/name if name == 'ports.csv' else ROOT/name
        if hashlib.sha256(path.read_bytes()).hexdigest() != digest:
            raise ValueError('Executed source or result changed: '+name)
    source = ROOT/'output/graduate-study-losses-20261130/separator.csv'
    base_keys = ['tau_s', 'wall_strength', 'cells', 'steps']
    key = lambda row: tuple(D(row[k]) for k in base_keys)
    base = {key(r): r for r in read(source)}
    rows = read(OUT/'ports.csv')
    maximum = D(0)
    with localcontext() as context:
        context.prec = 40
        chi = D('5.391719')*D('1.602176634e-19')
        inventory = D(10)*D(str(math.pi))*D('.0144')*D('.8')/(D('1.380649e-23')*D(500))
        for row in rows:
            original = base[key(row)]
            g = D(row['fraction'])/(1-D(row['fraction']))
            slip = D(original['slip_w'])*(D('.01')/D('.99'))*D(10000)/(g*D(row['collision_hz']))
            heat = D(original['ohmic_w'])/D(row['conductivity_s_m'])
            neutral = D(original['neutral_drive_w'])
            growth = chi*inventory*g*(D(original['remaining_inventory'])-1)/(5*D(row['tau_s']))
            birth = growth+D(original['ion_floor_w_at_1s'])*g/(D('.01')/D('.99'))/D(row['lifetime_s'])
            expected = {'neutral_w': neutral, 'port_w': neutral+slip+heat, 'residual_w': heat,
                        'electron_gap_w': birth-heat, 'generous_gap_w': birth-heat-slip}
            for name, value in expected.items():
                error = abs(D(row[name])-value)
                maximum = max(maximum, error)
                if error > max(D('1e-14'), abs(value)*D('1e-11')):
                    raise ValueError('Independent port replay failed: '+name)
            flags = dict(production_only_possible=birth >= 0,
                         naive_terminal_pass=birth >= 0 and birth <= neutral+slip+heat,
                         generous_not_excluded=birth >= 0 and birth <= heat+slip)
            if any(row[name] != str(value) for name, value in flags.items()):
                raise ValueError('Independent power classification failed.')
    result = dict(status='DECIMAL_PORT_REPLAY_PASS', rows=len(rows),
                  max_absolute_power_difference_w=float(maximum),
                  scope='Independent arithmetic on the same prescribed model; not independent physical validation.',
                  sha256={str(p.relative_to(ROOT)): hashlib.sha256(p.read_bytes()).hexdigest()
                          for p in (source, Path(__file__), OUT/'evidence.json')})
    (OUT/'audit.json').write_text(json.dumps(result, indent=2)+'\n')
    print(json.dumps(result, indent=2))


if __name__ == '__main__':
    audit()
