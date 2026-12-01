"""Bound missing-chain arrivals for any reviewed tungsten branch fractions.

Giving every allowed residual branch its full channel rate is an entrywise
upper production model. It is a bound, not a physical inventory.
"""
import argparse
from copy import deepcopy
import json
from pathlib import Path
import numpy as np
import openmc.data
import openmc.deplete
from activation_bound import bound
from lumped_products import fold
from branch_sensitivity import SIGNATURES
from radiation_accounting import sha


def run(base,depth,variant_path,output):
    base,variant_path,output=map(Path,[base,variant_path,output])
    if output.exists():raise FileExistsError(output)
    tag=f'n{depth}-r{1 if depth==8 else 2}-{101 if depth==8 else 202}'
    spectrum_path=base/f'activation-spectrum-steel-{tag}/spectrum-results.json'
    rates_path=base/f'activation-rates-steel-v3-n{depth}.json';chain_path=base/'activation-data/chain-steel-2025.xml'
    history_path=base/f'activation-history-steel-v6-r2-n{depth}.json';library_path=base/'activation-data/activation-library-v3.xml'
    variant=json.loads(variant_path.read_text())
    for p,digest in variant['inputSHA256'].items():
        if sha(p)!=digest:raise ValueError('Stale branch variant.')
    chain=openmc.deplete.Chain.from_xml(chain_path)
    for parent,mt in SIGNATURES:
        channel='(n,2n)' if mt==16 else '(n,gamma)'
        chain[parent].reactions=[r._replace(branching_ratio=1.) if r.type==channel else r for r in chain[parent].reactions]
    rates=json.loads(rates_path.read_text());spectrum=json.loads(spectrum_path.read_text())
    initial_path=base/'radiation-accounting-steel-final-101/accounting-input.json';initial=json.loads(initial_path.read_text())['inventories']
    library=openmc.data.DataLibrary.from_xml(library_path);paths={n:e['path'] for e in library.libraries for n in e['materials']}
    lumped=fold({n for r in initial for n in r['atoms'] if n!='C0'},paths,spectrum)
    rows=[];total=0
    for i,region_rates in enumerate(rates['rates']):
        atoms={n:v/depth for n,v in initial[i//depth]['atoms'].items()}
        if 'C0' in atoms:
            carbon=atoms.pop('C0');atoms.update({n:carbon*openmc.data.NATURAL_ABUNDANCE[n] for n in ['C12','C13']})
        high={n:{r:v+5*rates['conservativeSE'][i][n][r] for r,v in channels.items()} for n,channels in region_rates.items()}
        high_lumped={n:dict(lossPerAtomS=entry['lossPerAtomS'],productionPerAtomS={p:v+5*entry['productionConservativeSE'][p] for p,v in entry['productionPerAtomS'].items()}) for n,entry in lumped[i].items()}
        row=bound(chain,atoms,high,lumped=high_lumped);rows.append(row);total+=row['conditionalOmissionProbabilityUpper']
    probability=min(1.,total)
    if probability>1e-9:raise ValueError('The conservative branch variant exceeds the rare-path gate.')
    history=json.loads(history_path.read_text());history['regions'][depth:]=variant['backingRegions']
    inputs=[variant_path,history_path,spectrum_path,rates_path,chain_path,library_path,initial_path,Path(__file__),*[Path(__file__).with_name(n+'.py') for n in ['activation_bound','lumped_products','branch_sensitivity']]]
    history['inputSHA256'].update({str(p.resolve()):sha(p) for p in inputs})
    history.update(qualified=False,conditionalRatioSensitivity=True,conditionalOmissionProbabilityUpper=probability,
        branchBoundRegions=rows,scope='Conditional-ratio sensitivity inventory. Rare-path bound covers any fractions among reviewed tungsten targets. Unreported branches, absolute production mismatch and thermal gates remain open.')
    output.write_text(json.dumps(history,allow_nan=False)+'\n');return history


if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('base');p.add_argument('variant');p.add_argument('output');p.add_argument('--depth',type=int,choices=[8,16],default=8);a=p.parse_args();run(a.base,a.depth,a.variant,a.output)
