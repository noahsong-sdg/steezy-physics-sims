"""Check closed collision equilibrium. Keep source values and populations private."""
import argparse
import hashlib
import json
from pathlib import Path
import re
import subprocess

import numpy as np
from scipy.constants import Boltzmann, electron_volt, h, c
from scipy.linalg import solve

SOURCE_SHA = 'ab476d2df05c674c1369d25b09901963f16c6fe026b8baa44c1318a12203ec0a'


def number(token):
    return float(re.sub(r'(?<=\d)([+-]\d+)$', r'e\1', token))


def load_source(path):
    raw = path.read_bytes()
    if hashlib.sha256(raw).hexdigest() != SOURCE_SHA:
        raise ValueError('Source identity changed.')
    lines = raw.decode().splitlines()
    if lines[0].split()[:4] != ['Li+', '0', '3', '1']:
        raise ValueError('Require neutral lithium.')
    end = next(i for i in range(1, len(lines)) if lines[i].strip() == '-1')
    levels = []
    for line in lines[1:end]:
        match = re.search(r'\((\d+)\)(\d+)\(\s*([\d.]+)\)\s*([\d.]+)', line)
        if match is None or int(line.split()[0]) != len(levels) + 1:
            raise ValueError('Invalid level record.')
        multiplicity, orbital, xj, energy = map(float, match.groups())
        weight = 2 * xj + 1
        if weight != multiplicity * (2 * orbital + 1):
            raise ValueError('LS statistical weight mismatch.')
        levels.append((weight, energy))
    header = lines[end + 1].split()
    if header[:2] != ['1.00', '3'] or len(levels) != 9:
        raise ValueError('Require nine levels and type-3 data.')
    temperatures = np.array(list(map(number, header[2:])))
    pairs, ions = {}, set()
    for line in lines[end + 2:]:
        if line.strip() == '-1':
            break
        fields = line.split()
        if len(fields) != 17:
            raise ValueError('Invalid transition record length.')
        values = np.array(list(map(number, fields[3:])))
        if not np.all(np.isfinite(values)) or np.any(values < 0):
            raise ValueError('Invalid transition values.')
        if fields[0] == 'S':
            level = int(fields[1]) - 1
            if fields[2] != '+1' or level not in range(9) or level in ions:
                raise ValueError('Invalid ionization record.')
            ions.add(level)
        else:
            pair = tuple(int(v) - 1 for v in fields[:2])
            if pair in pairs or not np.isfinite(number(fields[2])) or number(fields[2]) < 0:
                raise ValueError('Invalid excitation record.')
            pairs[pair] = values
    if set(pairs) != {(u, l) for u in range(9) for l in range(u)} or ions != set(range(9)):
        raise ValueError('Incomplete transition inventory.')
    if len(temperatures) != 14 or not np.all(np.isfinite(temperatures)) or temperatures[0] <= 0 or not np.all(np.diff(temperatures) > 0):
        raise ValueError('Invalid temperature grid.')
    return np.array(levels), temperatures, pairs


def reference(levels, temperature, strengths):
    weights, energies = levels.T
    exponent = energies * (h * c * 100) / (Boltzmann * temperature)
    boltzmann = weights * np.exp(-exponent)
    boltzmann /= boltzmann.sum()
    # Assemble directed edges independently from the Rust matrix updates.
    edges = np.zeros((len(levels), len(levels)))
    for (upper, lower), strength in strengths.items():
        edges[upper, lower] = 8.629e-12 * strength / (weights[upper] * np.sqrt(temperature))
        edges[lower, upper] = 8.629e-12 * strength / (weights[lower] * np.sqrt(temperature)) * np.exp(exponent[lower] - exponent[upper])
    q = edges.T - np.diag(edges.sum(axis=1))
    scale = max(-np.diag(q))
    q /= scale
    matrix = q.copy()
    matrix[-1] = 1
    rhs = np.zeros(len(levels))
    rhs[-1] = 1
    return q, solve(matrix, rhs), boltzmann, scale


def run(source, executable, private_output):
    levels, temperatures, pairs = load_source(source)
    private_output.mkdir(parents=True, exist_ok=True)
    rows = []
    for index, temperature in enumerate(temperatures):
        if not 0.5 <= temperature * Boltzmann / electron_volt <= 20:
            continue
        strengths = {pair: values[index] for pair, values in pairs.items()}
        records = [f'T {temperature:.17e}']
        records += [f'L {i} {g:.17e} {energy:.17e}' for i, (g, energy) in enumerate(levels)]
        records += [f'C {u} {l} {value:.17e}' for (u, l), value in strengths.items()]
        payload = '\n'.join(records) + '\n'
        result = subprocess.run([str(executable)], input=payload, text=True, capture_output=True, check=True)
        (private_output / f'node-{index}.input').write_text(payload)
        (private_output / f'node-{index}.csv').write_text(result.stdout)
        lines = result.stdout.splitlines()
        native_scale, conservation, residual = map(float, lines[1].split(','))
        population = np.array([float(line.split(',')[1]) for line in lines[3:]])
        q, independent, analytic, scale = reference(levels, temperature, strengths)
        flux_errors = []
        for upper, lower in strengths:
            forward = q[upper, lower] * population[lower]
            reverse = q[lower, upper] * population[upper]
            if forward <= 0 or reverse <= 0:
                raise ValueError('Unrepresentable positive pair flux.')
            flux_errors.append(abs(forward - reverse) / max(forward, reverse))
        row = dict(node=index, scipy_error=float(max(abs(population-independent))),
                   boltzmann_error=float(max(abs(population-analytic))),
                   normalization_error=float(abs(population.sum()-1)), minimum_population=float(min(population)),
                   pair_flux_error=max(flux_errors), column_residual=conservation, stationary_residual=residual,
                   relative_scale_error=abs(native_scale-scale)/scale)
        row['passed'] = bool(row['scipy_error'] <= 1e-10 and row['boltzmann_error'] <= 1e-10
                         and row['normalization_error'] <= 1e-12 and row['minimum_population'] >= -1e-12
                         and row['pair_flux_error'] <= 1e-10 and conservation <= 1e-12 and residual <= 1e-12
                         and row['relative_scale_error'] <= 1e-12)
        rows.append(row)
    if not rows:
        raise ValueError('No applicable native temperatures.')
    return dict(source_sha256=SOURCE_SHA, node_count=len(rows), pair_count=36, rows=rows,
                passed=all(row['passed'] for row in rows), physical_validation=False, app_integration_allowed=False,
                normalization_limit='A common rate prefactor cancels from equilibrium; this check cannot validate its physical accuracy.')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('source', type=Path)
    parser.add_argument('executable', type=Path)
    parser.add_argument('private_output', type=Path)
    args = parser.parse_args()
    summary = run(args.source, args.executable.resolve(), args.private_output)
    print(json.dumps(summary, indent=2))
    raise SystemExit(0 if summary['passed'] else 1)
