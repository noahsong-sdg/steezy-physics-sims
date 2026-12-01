"""Keep conditional lithium radiation inputs and populated outputs private."""
import argparse
import hashlib
import json
from pathlib import Path
import subprocess

import numpy as np
from scipy.constants import Boltzmann, electron_volt, h, c
from scipy.linalg import solve

from check_lithium_populations import load_source, number, SOURCE_SHA


def native(executable, levels, temperature, strengths, radiation, density):
    records = [f'T {temperature:.17e}', f'N {density:.17e}']
    records += [f'L {i} {g:.17e} {energy:.17e}' for i, (g, energy) in enumerate(levels)]
    records += [f'C {u} {l} {value:.17e}' for (u, l), value in strengths.items()]
    records += [f'A {u} {l} {value:.17e}' for (u, l), value in radiation.items()]
    payload = '\n'.join(records)+'\n'
    result = subprocess.run([str(executable)], input=payload, text=True, capture_output=True, check=True)
    lines = result.stdout.splitlines()
    if lines[0] != 'scale_s_minus1,column_sum_residual,stationary_residual':
        raise ValueError('Native frequency unit mismatch.')
    diagnostics = list(map(float, lines[1].split(',')))
    population = np.array([float(line.split(',')[1]) for line in lines[3:]])
    return population, diagnostics, payload, result.stdout


def independent(levels, temperature, strengths, radiation, density):
    n = len(levels)
    edges = np.zeros((n, n))
    energies = levels[:, 1]*h*c*100
    collision = {}
    for (upper, lower), strength in strengths.items():
        down = density*8.629e-12*strength/(levels[upper, 0]*np.sqrt(temperature))
        up = density*8.629e-12*strength/(levels[lower, 0]*np.sqrt(temperature))*np.exp(-(energies[upper]-energies[lower])/(Boltzmann*temperature))
        edges[lower, upper] = up
        edges[upper, lower] = down
        collision[upper, lower] = (up, down)
    for (upper, lower), rate in radiation.items():
        edges[upper, lower] += rate
    q = edges.T-np.diag(edges.sum(axis=1))
    scale = max(-np.diag(q))
    q /= scale
    matrix = q.copy()
    matrix[-1] = 1
    rhs = np.zeros(n)
    rhs[-1] = 1
    return solve(matrix, rhs), scale, energies, collision


def energy_balance(population, energies, collision, radiation):
    incoming, outgoing = 0., 0.
    for (upper, lower), (up, down) in collision.items():
        gap = energies[upper]-energies[lower]
        incoming += gap*up*population[lower]
        outgoing += gap*down*population[upper]
    photons = sum((energies[u]-energies[l])*rate*population[u] for (u, l), rate in radiation.items())
    denominator = abs(incoming)+abs(outgoing)+abs(photons)
    if denominator <= 0:
        raise ValueError('No representable energy flux.')
    return float(abs(incoming-outgoing-photons)/denominator), float(photons)


def campaign(source, executable, private):
    levels, temperatures, pairs = load_source(source)
    lines = source.read_text().splitlines()
    end = next(i for i in range(1, len(lines)) if lines[i].strip() == '-1')
    radiation = {}
    for line in lines[end+2:]:
        if line.strip() == '-1':
            break
        fields = line.split()
        if fields[0] != 'S':
            radiation[tuple(int(v)-1 for v in fields[:2])] = number(fields[2])
    if set(radiation) != set(pairs):
        raise ValueError('Radiation inventory differs from pinned transition inventory.')
    private.mkdir(parents=True, exist_ok=True)
    rows = []
    for index, temperature in enumerate(temperatures):
        if not 0.5 <= temperature*Boltzmann/electron_volt <= 20:
            continue
        strengths = {pair: values[index] for pair, values in pairs.items()}
        for density in (1e14, 1e16, 1e18, 1e20, 1e22):
            population, diagnostics, payload, stdout = native(executable, levels, temperature, strengths, radiation, density)
            expected, scale, energies, collision = independent(levels, temperature, strengths, radiation, density)
            energy_error, photon_power = energy_balance(population, energies, collision, radiation)
            row = dict(node=index, density_m3=density, population=population.tolist(),
                       population_error=float(max(abs(population-expected))), normalization_error=float(abs(sum(population)-1)),
                       minimum_population=float(min(population)), energy_error=energy_error,
                       photon_power_w_per_atom=photon_power, column_error=diagnostics[1], stationary_error=diagnostics[2],
                       scale_error=abs(diagnostics[0]-scale)/scale)
            row['passed'] = bool(row['population_error'] <= 1e-10 and row['normalization_error'] <= 1e-12
                                 and row['minimum_population'] >= -1e-12 and energy_error <= 1e-10
                                 and row['column_error'] <= 1e-12 and row['stationary_error'] <= 1e-12 and row['scale_error'] <= 1e-12)
            stem = f'node-{index}-density-{density:.0e}'
            (private/f'{stem}.input').write_text(payload)
            (private/f'{stem}.csv').write_text(stdout)
            rows.append(row)
    if not rows:
        raise ValueError('No applicable cases.')
    result = dict(source_sha256=SOURCE_SHA, rows=rows, passed=all(row['passed'] for row in rows))
    (private/'results.json').write_text(json.dumps(result, indent=2)+'\n')
    return dict(passed=result['passed'], cases=len(rows), level_count=len(levels), pair_count=len(pairs), source_sha256=SOURCE_SHA,
                maximum_errors={key:max(row[key] for row in rows) for key in ['population_error','normalization_error','energy_error','column_error','stationary_error','scale_error']},
                physical_validation=False, app_integration_allowed=False,
                private_results_sha256=hashlib.sha256((private/'results.json').read_bytes()).hexdigest(),
                script_sha256=hashlib.sha256(Path(__file__).read_bytes()).hexdigest(),
                executable_sha256=hashlib.sha256(executable.read_bytes()).hexdigest())


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('source', type=Path)
    parser.add_argument('executable', type=Path)
    parser.add_argument('private_output', type=Path)
    parser.add_argument('summary', type=Path)
    args = parser.parse_args()
    summary = campaign(args.source, args.executable.resolve(), args.private_output)
    args.summary.write_text(json.dumps(summary, indent=2)+'\n')
    print(json.dumps(summary, indent=2))
    raise SystemExit(0 if summary['passed'] else 1)
