"""Keep independent-seed consistency separate from detector precision."""
import argparse
import json
from pathlib import Path
import re
import numpy as np
import openmc
from official_fng import CELLS, compare, sha


def seed_checks(one, two, relative_limit=.1):
    if [(r['cell'],r['foil']) for r in one] != [(r['cell'],r['foil']) for r in two]:
        raise ValueError('Detector responses do not match between seeds.')
    checks=[]
    for a,b in zip(one,two):
        precision=all(r['calculated']>0 and r['relativeMCSE'] is not None and
                      0<r['relativeMCSE']<=relative_limit for r in [a,b])
        combined=float(np.hypot(a['calculatedSE'],b['calculatedSE']))
        consistency=bool(abs(a['calculated']-b['calculated'])<=5*combined)
        checks.append(dict(cell=a['cell'],foil=a['foil'],precisionPassed=precision,
                           fiveSEConsistencyPassed=consistency,passed=bool(precision and consistency)))
    return checks


def report(archive, directories, output):
    output=Path(output)
    if output.exists():raise FileExistsError(output)
    records=[]; inputs={}; seeds=set(); reference=None
    for path in map(Path,directories):
        manifest=json.loads((path/'official-model.json').read_text())
        if (path/'termination.json').exists():raise ValueError('Incomplete native run.')
        if manifest['seed'] in seeds:raise ValueError('Independent seeds are required.')
        seeds.add(manifest['seed'])
        physics={name:sha(path/name) for name in ['geometry.xml','materials.xml','tallies.xml']}
        # All source terms, including angle-energy correlations, must match.
        from lxml import etree
        settings=etree.parse(path/'settings.xml')
        physics['sources']=[etree.tostring(e,method='c14n').decode() for e in settings.findall('source')]
        if reference is not None and physics!=reference:raise ValueError('Transport physics differs between seeds.')
        reference=physics
        packet=compare(archive,path)
        with openmc.StatePoint(path/'statepoint.40.h5') as state:
            if state.seed!=manifest['seed'] or state.n_particles*state.n_batches!=manifest['histories']:
                raise ValueError('Statepoint seed or history count differs from manifest.')
        log=path/'run.log'; text=log.read_text()
        runtime=float(re.search(r'Total time elapsed\s*=\s*([\d.e+-]+)',text).group(1))
        deep=[r for r in packet['rows'] if r['group']==1 and r['cell'] in CELLS[1][8:]]
        records.append(dict(run=str(path),seed=manifest['seed'],histories=manifest['histories'],runtimeS=runtime,
                            maximumLoggedSecondaryGeneration=max(map(int,re.findall(r'tracks:\s*(\d+)',text)),default=0),
                            zeroScores=sum(not r['positiveScore'] for r in packet['rows']),deep=deep))
        for p in [path/'official-model.json',path/'official-comparison.json',path/'statepoint.40.h5',log]:inputs[str(p.resolve())]=sha(p)
    if len(records)!=2:raise ValueError('Supply exactly two completed independent runs.')
    checks=seed_checks(records[0]['deep'],records[1]['deep'])
    result=dict(qualified=False,appIntegrationAllowed=False,relativeMCSELimit=.1,
                deepPrecisionScreenPassed=bool(checks and all(c['passed'] for c in checks)),
                records=records,independentSeedChecks=checks,inputSHA256=inputs,
                interpretation='10% per-run MC standard-error screen plus five combined-SE seed consistency. This is not general convergence, benchmark agreement or device qualification. Logged generation counts are not peak RSS or a global track bound.')
    result['inputSHA256'][str(Path(__file__).resolve())]=sha(__file__)
    output.write_text(json.dumps(result,indent=2,allow_nan=False)+'\n')
    return result


if __name__=='__main__':
    parser=argparse.ArgumentParser();parser.add_argument('archive');parser.add_argument('one');parser.add_argument('two');parser.add_argument('output')
    args=parser.parse_args();report(args.archive,[args.one,args.two],args.output)
