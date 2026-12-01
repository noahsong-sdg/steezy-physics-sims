"""Resolve neutron film heating and bound residual heating for thermal use."""
import json
import os
from pathlib import Path
import numpy as np
import openmc
from beam_target import model, run, results
from convergence import verify_snapshot

_BENCH = Path(os.environ.get('FUSION_BENCHMARK_DIR', '/Users/noahs/Developer/fusion-framework-benchmark'))
OUTPUT = Path(os.environ.get('FILM_THERMAL_OUTPUT', str(_BENCH / 'film-thermal')))
SOURCE = Path(os.environ.get('FILM_THERMAL_SOURCE', str(_BENCH / 'film-thermal-source.json')))
SEEDS = [101, 202, 303]


def main():
    OUTPUT.mkdir(exist_ok=True)
    protocol = dict(film_neutron_max_bin_relative_se=.05, thick_estimator_agreement_sigma=3,
                    thermal_tolerance_K=.001, sensitivity_standard_errors=5,
                    scope='Constant app thermal coefficients; cold transport; no temperature feedback.',
                    residual='Film non-neutron heat lies between zero and whole-domain non-neutron heat.',
                    thermal_envelope='Add whole-domain non-neutron mean + five SE at the film front.',
                    thick_reference='1000x film thickness and source depths, unchanged density and source spectrum; estimator test only.')
    (OUTPUT/'protocol.json').write_text(json.dumps(protocol, indent=2)+'\n')
    thick = json.loads(SOURCE.read_text())
    thick['target']['filmThicknessM'] *= 1000
    for b in thick['bins']:
        b['z0M'] *= 1000
        b['z1M'] *= 1000
    reference = OUTPUT/'thick-source.json'
    reference.write_text(json.dumps(thick, indent=2)+'\n')
    rows = []
    for backing in ['copper', 'stainless316']:
        cases = [(n, seed, 8, False) for n in [100000, 400000] for seed in SEEDS]
        cases += [(100000, seed, 8, True) for seed in SEEDS]
        cases += [(400000, 101, 16, False)]
        for n, seed, depth, is_thick in cases:
            directory = OUTPUT/f'{backing}-n{n}-s{seed}-d{depth}-thick{int(is_thick)}'
            snapshot = reference if is_thick else SOURCE
            if (directory/'results.json').exists():
                verify_snapshot(directory, snapshot)
                data = json.loads((directory/'results.json').read_text())
            else:
                model(snapshot, directory, backing, n, seed, depth=depth, low_variance=True)
                run(directory)
                data = results(directory)
            with openmc.StatePoint(directory/'statepoint.30.h5') as sp:
                assert sp.get_tally(name='neutron_depth_track').estimator == 'tracklength'
                assert int(sp.n_particles) == n and int(sp.seed) == seed
            rows.append(dict(backing=backing,n=n,seed=seed,depth=depth,thick=is_thick,data=data))
            (OUTPUT/'runs.json').write_text(json.dumps(rows, indent=2)+'\n')
            relative = np.array(data['neutron_depth_track']['standardErrorW'][:depth])/data['neutron_depth_track']['meanW'][:depth]
            print(directory.name, 'film worst relative SE', float(relative.max()), flush=True)
    summarize(rows)


def summarize(rows):
    summary = {}
    for backing in ['copper', 'stainless316']:
        final = [r for r in rows if r['backing']==backing and (r['n'],r['depth'],r['thick'])==(400000,8,False)]
        neutron = np.mean([r['data']['neutron_depth_track']['meanW'] for r in final], axis=0)
        neutron_se = np.sqrt(np.sum([np.array(r['data']['neutron_depth_track']['standardErrorW'])**2 for r in final], axis=0))/3
        other = np.mean([np.array(r['data']['other_depth']['meanW']).reshape(16,3).sum(axis=1) for r in final], axis=0)
        # Sum component SEs conservatively because their covariance is not stored.
        other_se = np.sqrt(np.sum([np.array(r['data']['other_depth']['standardErrorW']).reshape(16,3).sum(axis=1)**2 for r in final], axis=0))/3
        total_other = np.mean([sum(r['data']['other_total']['meanW']) for r in final])
        total_other_se = np.sqrt(sum(sum(r['data']['other_total']['standardErrorW'])**2 for r in final))/3
        errors = []
        for r in rows:
            if r['backing'] != backing or not r['thick']:
                continue
            d = r['data']
            direct = d['particle_heating']['meanW'][0]
            direct_se = d['particle_heating']['standardErrorW'][0]
            track = d['neutron_track']['meanW'][0]
            track_se = d['neutron_track']['standardErrorW'][0]
            # SE sum bounds the SE of a difference without a stored covariance.
            errors.append(abs(direct-track)/(direct_se+track_se))
        summary[backing] = dict(neutronW=neutron.tolist(),neutronSEW=neutron_se.tolist(),
            otherW=other.tolist(),otherSEW=other_se.tolist(),
            residualFilmUpperW=float(total_other+5*total_other_se),
            maxFilmRelativeSE=float(max(
                max(np.array(r['data']['neutron_depth_track']['standardErrorW'][:8])/r['data']['neutron_depth_track']['meanW'][:8]) for r in final)),
            thickMaxDifferenceInSESums=max(errors))
    (OUTPUT/'summary.json').write_text(json.dumps(summary, indent=2)+'\n')
    print(json.dumps(summary,indent=2),flush=True)


if __name__ == '__main__':
    main()
