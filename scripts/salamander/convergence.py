"""Run independent seeds and source, mapping, and tally refinements offline."""
import csv
import json
import os
from pathlib import Path
import statistics
import subprocess
from beam_target import model, run, results

ROOT = Path(__file__).resolve().parents[2]
_BENCH = Path(os.environ.get('FUSION_BENCHMARK_DIR', '/Users/noahs/Developer/fusion-framework-benchmark'))
OUTPUT = Path(os.environ.get('BEAM_TARGET_CONVERGENCE_OUTPUT', str(_BENCH / 'beam-target-convergence')))
SEEDS = [101, 202, 303]


def verify_snapshot(directory, snapshot):
    if json.loads((directory/'source.json').read_text()) != json.loads(snapshot.read_text()):
        raise ValueError(f'Stale source snapshot in {directory}; use a new study directory.')


def main():
    OUTPUT.mkdir(exist_ok=True)
    protocol = dict(seeds=SEEDS, batches=30, populations=[1000, 10000, 100000],
                    source_bins=[100, 400, 1600], mapping_sectors=[32, 64, 128], depth_bins=[8, 16],
                    backing_heat_relative_95_percent_half_width=.05,
                    backing_depth_relative_standard_error=.10,
                    refinement_relative_allowance=.01,
                    film_gate='At least one nonzero score and resolved uncertainty; zero scores never pass.',
                    scope='Cold target transport; no thermal mesh or temperature feedback claim.')
    (OUTPUT/'protocol.json').write_text(json.dumps(protocol, indent=2)+'\n')
    snapshots = {}
    for bins in [100, 400, 1600]:
        snapshots[bins] = OUTPUT/f'source-{bins}.json'
        subprocess.run([str(ROOT/'node_modules/.bin/tsx'), str(ROOT/'scripts/salamander/export-source.ts'),
                        str(snapshots[bins]), str(bins)], cwd=ROOT, check=True)
    record_file = OUTPUT/'runs.json'
    records = json.loads(record_file.read_text()) if record_file.exists() else []
    settings = [(n, seed, 400, 64, 8) for n in protocol['populations'] for seed in SEEDS]
    settings += [(100000, seed, bins, 64, 8) for bins in [100, 1600] for seed in SEEDS]
    settings += [(10000, 101, 400, sectors, 8) for sectors in [32, 128]]
    settings += [(100000, seed, 400, 64, 16) for seed in SEEDS]
    for backing in ['copper', 'stainless316']:
        for n, seed, bins, sectors, depth in settings:
            directory = OUTPUT/f'{backing}-n{n}-s{seed}-b{bins}-m{sectors}-d{depth}'
            if any((r['backing'],r['n'],r['seed'],r['bins'],r['sectors'],r['depth']) ==
                   (backing,n,seed,bins,sectors,depth) for r in records):
                stored = directory if (directory/'results.json').exists() else directory.with_name(directory.name+'-retry')
                verify_snapshot(stored, snapshots[bins])
                continue
            if directory.exists():
                directory = directory.with_name(directory.name+'-retry')
            model(snapshots[bins], directory, backing, n, seed, sectors, depth)
            timing = run(directory)
            data = results(directory)
            means = data['material_heating']['meanW']
            particles = data['particle_heating']['meanW']
            spatial = data['depth_heating']['meanW']
            for cell in range(2):
                assert abs(sum(particles[cell*4:(cell+1)*4])-means[cell]) < 1e-12
                assert abs(sum(spatial[cell*depth:(cell+1)*depth])-means[cell]) < 1e-12
            with (directory/'transport_out.csv').open() as stream:
                mapped = float(list(csv.DictReader(stream))[-1]['nuclear_heat_W'])
            # Cardinal's owning source defines EV_TO_JOULE=1.6022e-19.
            source = json.loads(snapshots[bins].read_text())
            expected = sum(means)*1.6022e-19/source['sourceEVJ']
            assert abs(mapped/expected-1) < 1e-9
            record = dict(backing=backing, n=n, seed=seed, bins=bins, sectors=sectors, depth=depth,
                          seconds=timing['seconds'], mappedW=mapped, data=data,
                          transfer_relative_error=abs(mapped/expected-1))
            records.append(record)
            (OUTPUT/'runs.json').write_text(json.dumps(records, indent=2)+'\n')
            print(f'{directory.name}: heat={sum(means):.8g} W; {timing["seconds"]:.2f}s', flush=True)
    summarize(records)


def summarize(records):
    summary = {}
    for backing in ['copper', 'stainless316']:
        rows = [r for r in records if r['backing'] == backing]
        groups = {}
        for n in [1000, 10000, 100000]:
            sample = [r for r in rows if (r['n'], r['bins'], r['sectors'], r['depth']) == (n,400,64,8)]
            values = [r['data']['material_heating']['meanW'][1] for r in sample]
            mean = statistics.mean(values)
            half = 4.3026527299*statistics.stdev(values)/3**.5
            batch_half = 1.987*(sum(r['data']['material_heating']['standardErrorW'][1]**2 for r in sample)**.5)/3
            groups[n] = dict(meanW=mean, seed95HalfWidthW=half, batch95HalfWidthW=batch_half,
                             relativeHalfWidth=max(half,batch_half)/mean,
                             maxBackingBinRelativeSE=max(
                                 error/value for r in sample for value,error in zip(
                                     r['data']['depth_heating']['meanW'][8:],
                                     r['data']['depth_heating']['standardErrorW'][8:]) if value > 0))
        refinements = {}
        for bins in [100, 1600]:
            paired = []
            for seed in SEEDS:
                base = next(r for r in rows if (r['n'],r['seed'],r['bins'],r['sectors'],r['depth']) == (100000,seed,400,64,8))
                fine = next(r for r in rows if (r['n'],r['seed'],r['bins'],r['sectors'],r['depth']) == (100000,seed,bins,64,8))
                paired.append(fine['data']['material_heating']['meanW'][1]-base['data']['material_heating']['meanW'][1])
            refinements[bins] = dict(pairedMeanChangeW=statistics.mean(paired),
                                    paired95HalfWidthW=4.3026527299*statistics.stdev(paired)/3**.5)
        summary[backing] = dict(populations=groups, sourceRefinements=refinements,
                               film_nonzero_runs=sum(r['data']['material_heating']['meanW'][0] != 0 for r in rows),
                               maxTransferRelativeError=max(r['transfer_relative_error'] for r in rows),
                               app_integration=False)
        final = [r for r in rows if (r['n'],r['bins'],r['sectors'],r['depth']) == (100000,400,64,8)]
        film_mean = statistics.mean(r['data']['material_heating']['meanW'][0] for r in final)
        film_se = sum(r['data']['material_heating']['standardErrorW'][0]**2 for r in final)**.5/3
        summary[backing]['film'] = dict(meanW=film_mean, combinedBatchStandardErrorW=film_se,
            emptyDepthBinsAcrossFinalSeeds=sum(v == 0 for r in final for v in r['data']['depth_heating']['meanW'][:8]))
        reference = next(r for r in rows if (r['n'],r['seed'],r['bins'],r['sectors'],r['depth']) == (10000,101,400,64,8))
        summary[backing]['mappingMaxRelativeChange'] = max(abs(r['mappedW']/reference['mappedW']-1)
            for r in rows if (r['n'],r['seed'],r['bins'],r['depth']) == (10000,101,400,8))
        depth_error = []
        for seed in SEEDS:
            coarse = next(r for r in final if r['seed'] == seed)['data']['depth_heating']['meanW']
            fine = next(r for r in rows if (r['n'],r['seed'],r['bins'],r['sectors'],r['depth']) ==
                        (100000,seed,400,64,16))['data']['depth_heating']['meanW']
            depth_error.extend(abs(fine[2*i]+fine[2*i+1]-value) for i,value in enumerate(coarse))
        summary[backing]['depthRebinMaxDifferenceW'] = max(depth_error)
        summary[backing]['gates'] = dict(
            backingStatistics=groups[100000]['relativeHalfWidth'] < .05,
            backingDepthStatistics=groups[100000]['maxBackingBinRelativeSE'] < .10,
            sourceRefinement=all((abs(v['pairedMeanChangeW'])+v['paired95HalfWidthW'])/groups[100000]['meanW'] < .01
                                 for v in refinements.values()),
            mapping=summary[backing]['mappingMaxRelativeChange'] < 1e-9,
            depthRebin=max(depth_error) < 1e-12,
            filmSpatialResolved=summary[backing]['film']['emptyDepthBinsAcrossFinalSeeds'] == 0)
    (OUTPUT/'summary.json').write_text(json.dumps(summary, indent=2)+'\n')
    print(json.dumps(summary, indent=2), flush=True)


if __name__ == '__main__':
    main()
