"""Rank missing evaluations by first arrivals during the frozen irradiation.

Unsupported states are absorbing counters. Their populations are arrival counts,
not physical inventories or decay heat. Probability bounds are conditional on
the supplied reaction-rate envelope and evaluated decay model.
"""
import argparse
import json
from pathlib import Path
import numpy as np
import openmc.deplete
from openmc.deplete.cram import CRAM48
from scipy.sparse import csc_matrix,block_diag,diags
from activation_coverage import frontier
from lumped_products import fold
from radiation_accounting import sha
from reaction_energy import ARCHIVE
from activation_bound import bound


def arrivals(chain,initial,rates,duration,lumped=None,production_upper=False,cooldown=0,steps=1):
    if any(not np.isfinite(v) or v<0 for v in [duration,cooldown,*initial.values()]):
        raise ValueError('Counts and duration must be finite and nonnegative.')
    if not isinstance(steps,int) or steps<1:raise ValueError('Select a positive integer step count.')
    coverage=frontier(chain,initial,rates,lumped)
    stopped=set(coverage['missingEvaluations'])|set(coverage['unresolvedDaughters'])
    if any(n not in chain.nuclide_dict for n in initial):
        raise ValueError('Initial nuclides require evaluated chain entries.')
    index=dict(chain.nuclide_dict)
    for name in sorted(stopped-index.keys()):index[name]=len(index)
    table=openmc.deplete.ReactionRates(['region'],[n.name for n in chain.nuclides],chain.reactions)
    for name,channels in rates.items():
        if name in stopped:continue
        for reaction,value in channels.items():
            if not np.isfinite(value) or value<0:raise ValueError('Rates must be finite and nonnegative.')
            table.set('region',name,reaction,value)
    base=csc_matrix(chain.form_matrix(table[0])).tolil()
    decay=csc_matrix(chain.decay_matrix).tolil()
    if production_upper:
        # Add back neutron losses while retaining every production term.
        # This positive-system comparison avoids competition between channels.
        losses=[sum(rates.get(n.name,{}).values()) if n.name not in stopped else 0 for n in chain.nuclides]
        base+=diags(losses)
    # Stop decay as well as neutron reactions at the first unsupported state.
    for name in stopped:
        if name in chain.nuclide_dict:
            base[:,index[name]]=0;decay[:,index[name]]=0
    matrix=block_diag((base,csc_matrix((len(index)-len(chain.nuclides),)*2)),format='lil')
    for parent,record in (lumped or {}).items():
        if parent in stopped or parent not in coverage['reachable']:continue
        i=index[parent];loss=record['lossPerAtomS']
        if not np.isfinite(loss) or loss<0:raise ValueError('Lumped loss must be finite and nonnegative.')
        if not production_upper:matrix[i,i]-=loss
        for daughter,rate in record['productionPerAtomS'].items():
            if not np.isfinite(rate) or rate<0:raise ValueError('Lumped rates must be finite and nonnegative.')
            if rate:matrix[index[daughter],i]+=rate
    state=np.zeros(len(index))
    for name,count in initial.items():state[index[name]]=count
    result=state;on=matrix.tocsc()
    if duration:
        for _ in range(steps):result=CRAM48(on,result,duration/steps)
    if cooldown:
        off=block_diag((decay,csc_matrix((len(index)-len(chain.nuclides),)*2)),format='csc')
        for _ in range(steps):result=CRAM48(off,result,cooldown/steps)
    return {name:float(result[index[name]]) for name in sorted(stopped)}


def probability_bound(counts):
    if any(not np.isfinite(v) or v<0 for v in counts.values()):
        raise ValueError('Arrival upper counts must be finite and nonnegative.')
    # An occurrence creates at least one atom. Markov's inequality then gives
    # P(any excluded state occurs) <= E(total first-arrival atoms).
    return min(1.,sum(counts.values()))


def run(parent,chain_path,library_path,spectrum_path,rates_path,output):
    parent=Path(parent);output=Path(output)
    if output.exists():raise FileExistsError(output)
    record=json.loads(Path(rates_path).read_text())
    for path,digest in record['inputSHA256'].items():
        if sha(path)!=digest:raise ValueError(f'Stale activation rates: {path}')
    for path in [chain_path,library_path,spectrum_path]:
        if record['inputSHA256'].get(str(Path(path)))!=sha(path):
            raise ValueError('Rates do not match the requested chain, library and spectrum.')
    manifest_path=Path(library_path).with_suffix('.json')
    manifest=json.loads(manifest_path.read_text())
    if manifest['librarySHA256']!=sha(library_path):raise ValueError('Stale activation library index.')
    for entry in manifest['files'].values():
        if sha(entry['path'])!=entry['sha256']:raise ValueError('Stale activation cross sections.')
    spectrum=json.loads(Path(spectrum_path).read_text());depth=spectrum['depth']
    initial=json.loads((parent/'accounting-input.json').read_text())['inventories']
    names={name for layer in initial for name in layer['atoms'] if name!='C0'}
    library=openmc.data.DataLibrary.from_xml(library_path)
    paths={n:e['path'] for e in library.libraries for n in e['materials']}
    lumped=fold(names,paths,spectrum)
    chain=openmc.deplete.Chain.from_xml(chain_path);regions=[];upper_regions=[];total={};total_upper={};remainder=0;arithmetic=0
    for i,rates in enumerate(record['rates']):
        atoms={n:a/depth for n,a in initial[i//depth]['atoms'].items()}
        if 'C0' in atoms:
            carbon=atoms.pop('C0')
            atoms.update({n:carbon*openmc.data.NATURAL_ABUNDANCE[n] for n in ['C12','C13']})
        counts=bound(chain,atoms,rates,lumped=lumped[i])['firstArrivalUpperAtoms'];regions.append(counts)
        for name,count in counts.items():total[name]=total.get(name,0)+count
        high={n:{r:v+5*record['conservativeSE'][i][n][r] for r,v in channels.items()} for n,channels in rates.items()}
        high_lumped={n:dict(lossPerAtomS=row['lossPerAtomS'],productionPerAtomS={product:v+5*row['productionConservativeSE'][product]
            for product,v in row['productionPerAtomS'].items()}) for n,row in lumped[i].items()}
        bounded=bound(chain,atoms,high,lumped=high_lumped)
        fine=bounded['firstArrivalUpperAtoms']
        remainder+=bounded['seriesRemainderAtoms'];arithmetic+=bounded['arithmeticAllowanceAtoms']
        upper_regions.append(fine)
        for name,count in fine.items():total_upper[name]=total_upper.get(name,0)+count
    result=dict(qualified=False,exposureS=10,cooldownS=5,meanRateUpperRegions=regions,upperRegions=upper_regions,
        meanRateArrivalUpperAtoms=dict(sorted(total.items(),key=lambda item:item[1],reverse=True)),
        firstArrivalUpperAtoms=dict(sorted(total_upper.items(),key=lambda item:item[1],reverse=True)),
        conditionalOmissionProbabilityUpper=min(1.,probability_bound(total_upper)+remainder+arithmetic),
        seriesRemainderAtoms=remainder,arithmeticAllowanceAtoms=arithmetic,
        scope='Absorbing first-arrival counters; positive decay-closure bound with no neutron losses, rates plus five summed standard errors, and evaluated decay. Not an inventory or heat estimate. The rate envelope is not a simultaneous confidence interval.',
        inputSHA256={str(p):sha(p) for p in [Path(__file__),Path(chain_path),Path(library_path),manifest_path,ARCHIVE,Path(spectrum_path),Path(rates_path),parent/'accounting-input.json',
            *[Path(__file__).with_name(n+'.py') for n in ['activation_coverage','activation_bound','lumped_products','activation_rates']]]})
    output.write_text(json.dumps(result,indent=2)+'\n')
    return result


if __name__=='__main__':
    p=argparse.ArgumentParser()
    for name in ['parent','chain','library','spectrum','rates','output']:p.add_argument(name)
    a=p.parse_args();r=run(a.parent,a.chain,a.library,a.spectrum,a.rates,a.output)
    print(json.dumps(dict(list(r['firstArrivalUpperAtoms'].items())[:20]),indent=2))
