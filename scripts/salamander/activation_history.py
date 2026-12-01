"""Known-state inventory history with a separately qualified rare-path bound.

Unsupported nodes remain absorbing counters in the reduced system. They are
never emitted as physical heat sources. The strict full-chain solver is reused.
"""
from copy import deepcopy
import argparse
import json
from pathlib import Path
import openmc.data
import openmc.deplete
from activation_coverage import frontier
from activation_inventory import evolve
from lumped_products import fold
from radiation_accounting import sha


def reduced_chain(chain,coverage):
    stopped=set(coverage['missingEvaluations'])|set(coverage['unresolvedDaughters'])
    reduced=openmc.deplete.Chain();reduced.reactions=list(chain.reactions)
    for name in coverage['reachable']:
        # These nodes count first entries; they do not describe the unknown
        # state's actual stability, reactions, decay energy or radiation.
        node=openmc.deplete.Nuclide(name) if name in stopped else deepcopy(chain[name])
        reduced.nuclide_dict[name]=len(reduced.nuclides);reduced.nuclides.append(node)
    return reduced,stopped


def solve(chain,initial,rates,lumped,times,fusion=0):
    seed=dict(initial)
    if fusion:seed.setdefault('He4',0)
    coverage=frontier(chain,seed,rates,lumped)
    reduced,stopped=reduced_chain(chain,coverage)
    kept_rates={n:r for n,r in rates.items() if n in reduced.nuclide_dict and n not in stopped}
    kept_lumped={n:r for n,r in lumped.items() if n in reduced.nuclide_dict and n not in stopped}
    rows=evolve(reduced,initial,kept_rates,times,fusion_per_tritium_s=fusion,lumped_rates=kept_lumped)
    for row in rows:
        row['excludedArrivalCounters']={n:v for n,v in row['atoms'].items() if n in stopped}
        row['atoms']={n:v for n,v in row['atoms'].items() if n not in stopped}
    return rows


def run(parent,chain_path,library_path,spectrum_path,rates_path,priority_path,output):
    output=Path(output);parent=Path(parent)
    if output.exists():raise FileExistsError(output)
    priority=json.loads(Path(priority_path).read_text())
    for path,digest in priority['inputSHA256'].items():
        if sha(path)!=digest:raise ValueError(f'Stale rare-path bound: {path}')
    for path in [chain_path,library_path,spectrum_path,rates_path]:
        if priority['inputSHA256'].get(str(Path(path)))!=sha(path):raise ValueError('The rare-path bound belongs to different inputs.')
    probability=priority['conditionalOmissionProbabilityUpper']
    if probability>1e-9:raise ValueError('The conditional omitted-event bound exceeds 1e-9.')
    chain=openmc.deplete.Chain.from_xml(chain_path)
    spectrum=json.loads(Path(spectrum_path).read_text());rates=json.loads(Path(rates_path).read_text())
    initial=json.loads((parent/'accounting-input.json').read_text())['inventories']
    source=json.loads((parent/'source.json').read_text());depth=spectrum['depth']
    names={n for row in initial for n in row['atoms'] if n!='C0'}
    library=openmc.data.DataLibrary.from_xml(library_path)
    paths={n:e['path'] for e in library.libraries for n in e['materials']}
    lumped=fold(names,paths,spectrum);regions=[]
    times=[0,.1,.25,.5,1,2,4,6,8,10,10.01,10.1,10.25,10.5,11,12,13,14,15]
    for i,region_rates in enumerate(rates['rates']):
        atoms={n:a/depth for n,a in initial[i//depth]['atoms'].items()}
        if 'C0' in atoms:
            carbon=atoms.pop('C0');atoms.update({n:carbon*openmc.data.NATURAL_ABUNDANCE[n] for n in ['C12','C13']})
        low,high=[z/100 for z in spectrum['depthEdgesCM'][i:i+2]]
        births=sum(source['result']['particleRateS']*b['probability']*max(0,min(high,b['z1M'])-max(low,b['z0M']))/(b['z1M']-b['z0M']) for b in source['bins']) if i<depth else 0
        rows=solve(chain,atoms,region_rates,lumped[i],times,births/atoms['H3'] if i<depth else 0)
        regions.append(dict(z0M=low,z1M=high,samples=rows))
    result=dict(qualified=False,conditionalOmissionProbabilityUpper=probability,regions=regions,chain=str(chain_path),chainSHA256=sha(chain_path),
        scope='Known-state histories and explicit absorbing arrival counters. Conditional rare-path gate only; branch, emission, thermal and coupling gates remain separate.',
        inputSHA256={str(p):sha(p) for p in [Path(__file__),Path(priority_path),parent/'source.json',*[Path(__file__).with_name(n+'.py') for n in ['activation_inventory','activation_coverage','lumped_products']]]})
    output.write_text(json.dumps(result)+'\n');return result


if __name__=='__main__':
    p=argparse.ArgumentParser()
    for name in ['parent','chain','library','spectrum','rates','priority','output']:p.add_argument(name)
    a=p.parse_args();run(a.parent,a.chain,a.library,a.spectrum,a.rates,a.priority,a.output)
