"""Check actual-data coverage before solving or publishing an inventory."""
import argparse
import json
from pathlib import Path
import numpy as np
import openmc.data
import openmc.deplete
from activation_coverage import frontier
from activation_inventory import evolve
from lumped_products import fold as fold_lumped
from reaction_energy import ARCHIVE
from radiation_accounting import sha


def audit(parent,chain_path,library_path,spectrum_path,rates_path,output):
    parent=Path(parent);output=Path(output)
    if output.exists():raise FileExistsError(output)
    rates=json.loads(Path(rates_path).read_text())
    for path,digest in rates['inputSHA256'].items():
        if sha(path)!=digest:raise ValueError(f'Stale activation rate dependency: {path}')
    for path in [chain_path,library_path,spectrum_path]:
        if rates['inputSHA256'].get(str(Path(path)))!=sha(path):
            raise ValueError('Rates do not match the requested chain, library and spectrum.')
    library_path=Path(library_path)
    manifest=json.loads(library_path.with_suffix('.json').read_text())
    if sha(library_path)!=manifest['librarySHA256']:
        raise ValueError('Stale activation library index.')
    for record in manifest['files'].values():
        if sha(record['path'])!=record['sha256']:raise ValueError('Stale activation cross sections.')
    spectrum=json.loads(Path(spectrum_path).read_text())
    if spectrum['depth']*2!=len(rates['rates']):raise ValueError('Rate and depth counts differ.')
    chain=openmc.deplete.Chain.from_xml(chain_path)
    initial=json.loads((parent/'accounting-input.json').read_text())['inventories']
    source=json.loads((parent/'source.json').read_text())
    names={name for region in initial for name in region['atoms'] if name!='C0'}
    library=openmc.data.DataLibrary.from_xml(library_path)
    paths={n:e['path'] for e in library.libraries for n in e['materials']}
    lumped=fold_lumped(names,paths,spectrum)
    n=spectrum['depth'];rows=[]
    for i,region_rates in enumerate(rates['rates']):
        atoms={name:count/n for name,count in initial[i//n]['atoms'].items()}
        if 'C0' in atoms:
            carbon=atoms.pop('C0')
            atoms.update({name:carbon*openmc.data.NATURAL_ABUNDANCE[name] for name in ['C12','C13']})
        coverage=frontier(chain,atoms,region_rates,lumped[i])
        row=dict(region=i,initialAtoms=atoms,coverage=coverage,qualified=False)
        if not coverage['missingEvaluations'] and not coverage['unresolvedDaughters']:
            # One consumed tritium atom per D-T reaction. Rebin birth counts by
            # overlap with the source bins instead of assuming uniform burnup.
            low,high=np.asarray(spectrum['depthEdgesCM'])[i:i+2]/100
            rate=sum(source['result']['particleRateS']*b['probability']*
                max(0,min(high,b['z1M'])-max(low,b['z0M']))/(b['z1M']-b['z0M']) for b in source['bins']) if i<n else 0
            fusion=rate/atoms['H3'] if i<n else 0
            row['samples']=evolve(chain,atoms,region_rates,[0,.1,.5,1,2,4,6,8,10,10.1,10.5,11,12,13,14,15],
                fusion_per_tritium_s=fusion,lumped_rates=lumped[i])
            row['fusionPerTritiumS']=fusion
        rows.append(row)
    result=dict(regions=rows,qualified=False,coveragePassed=all('samples' in row for row in rows),
        scope='Coverage and full-matrix inventory diagnostic. Statistical, branch, thermal and coupling gates remain separate.',
        inputSHA256={str(path):sha(path) for path in [Path(chain_path),library_path,Path(spectrum_path),Path(rates_path),
            parent/'accounting-input.json',parent/'source.json',ARCHIVE,Path(__file__),
            *[Path(__file__).with_name(name+'.py') for name in ['activation_inventory','activation_coverage','lumped_products']]]})
    output.write_text(json.dumps(result)+'\n')
    return result


if __name__=='__main__':
    p=argparse.ArgumentParser()
    for name in ['parent','chain','library','spectrum','rates','output']:p.add_argument(name)
    a=p.parse_args();r=audit(a.parent,a.chain,a.library,a.spectrum,a.rates,a.output)
    print(json.dumps(dict(coveragePassed=r['coveragePassed'],solvedRegions=sum('samples' in s for s in r['regions']),
        missingNuclides=len({n for row in r['regions'] for n in row['coverage']['missingEvaluations']})),indent=2))
