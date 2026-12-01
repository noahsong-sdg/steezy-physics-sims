"""Offline flux-dependent tungsten branch audit against fixed chain fractions.

Only the explicit reviewed ZA/LFS/energy signatures below identify states.
Other state-resolved channels remain open; no global completeness claim.
"""
import argparse
from copy import deepcopy
import io
import json
from pathlib import Path
import zipfile
import numpy as np
import openmc.data
import openmc.deplete
from activation_rates import group_average,read_cross_sections
from lumped_products import production_average,fold
from activation_history import solve
from reaction_energy import ARCHIVE,evaluations
from radiation_accounting import sha

SIGNATURES={('W180',16):(74179,221900.,'W179_m1'),
            ('W182',102):(74183,309500.,'W183_m1'),
            ('W184',16):(74183,309500.,'W183_m1'),
            ('W184',102):(74185,197400.,'W185_m1'),
            ('W186',16):(74185,197400.,'W185_m1')}

DECAY_SIGNATURES={'W179_m1':(221910.,2,384.),'W183_m1':(309493.,7,5.2),'W185_m1':(197430.,6,100.2)}

def verify_states(path,chain):
    with zipfile.ZipFile(path) as archive:
        for name,(energy,state,half) in DECAY_SIGNATURES.items():
            mass=name.split('_')[0][1:]
            raw=archive.read(f'ENDF-B-VIII.0_decay/dec-074_W_{mass}m1.endf').decode()
            evaluation=openmc.data.endf.Evaluation(io.StringIO(raw))
            decay=openmc.data.Decay(evaluation)
            if (evaluation.target['excitation_energy'],evaluation.target['state'],decay.half_life.n)!=(energy,state,half) or chain[name].half_life!=half:
                raise ValueError('Unreviewed neutron-to-decay state identity.')


def products(evaluation,parent,mt,edges,total):
    za,energy,isomer=SIGNATURES[parent,mt];mf=9 if (9,mt) in evaluation.section else 10
    section=io.StringIO(evaluation.section[mf,mt]);head=openmc.data.endf.get_head_record(section);result={}
    for _ in range(head[4]):
        (qm,qi,zap,lfs),function=openmc.data.endf.get_tab1_record(section)
        if zap!=za or lfs not in [0,1] or not np.isclose(qm-qi,energy*lfs,rtol=0,atol=1):
            raise ValueError('Unreviewed tungsten product identity.')
        name=isomer if lfs else isomer.split('_')[0]
        if name in result:raise ValueError('Duplicate branch product.')
        result[name]=production_average(total,function,edges) if mf==9 else group_average(function,edges)
    if len(result)!=2:raise ValueError('Supply both ground and metastable production.')
    return result


def replace(chain,parent,channel,fractions):
    """Keep total loss and light products; replace only residual branch fractions."""
    if any(not np.isfinite(v) or v<0 for v in fractions.values()) or not np.isclose(sum(fractions.values()),1,atol=1e-12,rtol=0):
        raise ValueError('Branch fractions must be nonnegative and sum to one.')
    old=[r for r in chain[parent].reactions if r.type==channel]
    if {r.target for r in old}!=set(fractions):raise ValueError('Branch targets differ from the reviewed chain.')
    chain[parent].reactions=[r._replace(branching_ratio=fractions[r.target]) if r.type==channel else r for r in chain[parent].reactions]


def run(base,depth,output,conditional_ratios=False):
    base,output=Path(base),Path(output)
    if output.exists():raise FileExistsError(output)
    tag=f'n{depth}-r{1 if depth==8 else 2}-{101 if depth==8 else 202}'
    spectrum_path=base/f'activation-spectrum-steel-{tag}/spectrum-results.json'
    rates_path=base/f'activation-rates-steel-v3-n{depth}.json'
    chain_path=base/'activation-data/chain-steel-2025.xml';lib=base/'activation-data/activation-library-v3.xml'
    history_path=base/f'activation-history-steel-v6-r2-n{depth}.json'
    spectrum=json.loads(spectrum_path.read_text());rates=json.loads(rates_path.read_text());history=json.loads(history_path.read_text())
    for path,digest in rates['inputSHA256'].items():
        if sha(path)!=digest:raise ValueError('Stale activation rate input.')
    chain=openmc.deplete.Chain.from_xml(chain_path)
    decay_path=base/'activation-data/ENDF-B-VIII.0_decay.zip';verify_states(decay_path,chain)
    library=openmc.data.DataLibrary.from_xml(lib)
    paths={n:e['path'] for e in library.libraries for n in e['materials']}
    flux=np.asarray(spectrum['flux']);edges=np.asarray(spectrum['energyEdgesEV']);definitions=[]
    with zipfile.ZipFile(ARCHIVE) as archive:
        index=evaluations(ARCHIVE)
        for (parent,mt),(_,_,isomer) in SIGNATURES.items():
            channel='(n,2n)' if mt==16 else '(n,gamma)'
            if rates['selectedMTs'][parent][channel]!=[mt]:raise ValueError('Channel combines unsupported physical reactions.')
            evaluation=openmc.data.endf.Evaluation(io.StringIO(archive.read(index[parent]).decode()))
            total=next(iter(read_cross_sections(paths[parent]).reactions[mt].xs.values()))
            folded=products(evaluation,parent,mt,edges,total)
            yields={name:flux@values*1e-24 for name,values in folded.items()}
            total_rate=np.array([r[parent][channel] for r in rates['rates']]);summed=sum(yields.values())
            closure=np.divide(summed-total_rate,total_rate,out=np.zeros_like(summed),where=total_rate>0)
            fraction=np.divide(yields[isomer],summed,out=np.zeros_like(summed),where=summed>0)
            old=next(r.branching_ratio for r in chain[parent].reactions if r.type==channel and r.target==isomer)
            definitions.append(dict(parent=parent,channel=channel,isomer=isomer,fractions=fraction.tolist(),fixedFraction=old,maximumRelativeClosureError=float(abs(closure).max())))
    closure_passed=all(d['maximumRelativeClosureError']<=1e-3 for d in definitions)
    selected=[d for d in definitions if conditional_ratios or d['maximumRelativeClosureError']<=1e-3]
    initial=json.loads((base/'radiation-accounting-steel-final-101/accounting-input.json').read_text())['inventories'][1]['atoms']
    parents=set(initial)-{'C0'};lumped=fold(parents,paths,spectrum);regions=[]
    for i in range(depth,2*depth):
        local=deepcopy(chain)
        for entry in selected:
            f=entry['fractions'][i];name=entry['isomer'];replace(local,entry['parent'],entry['channel'],{name:f,name.split('_')[0]:1-f})
        atoms={n:v/depth for n,v in initial.items()}
        if 'C0' in atoms:
            carbon=atoms.pop('C0');atoms.update({n:carbon*openmc.data.NATURAL_ABUNDANCE[n] for n in ['C12','C13']})
        times=[s['timeS'] for s in history['regions'][i]['samples']]
        regions.append(dict(z0M=history['regions'][i]['z0M'],z1M=history['regions'][i]['z1M'],samples=solve(local,atoms,rates['rates'][i],lumped[i],times)))
    inputs=[spectrum_path,rates_path,chain_path,lib,history_path,ARCHIVE,decay_path,Path(__file__),*[Path(__file__).with_name(n+'.py') for n in ['activation_history','activation_rates','activation_inventory','lumped_products']]]
    result=dict(qualified=False,conditionalRatioSensitivity=conditional_ratios,productionClosurePassed=closure_passed,appliedChannels=[dict(parent=d['parent'],channel=d['channel']) for d in selected],definitions=definitions,backingRegions=regions,inputSHA256={str(p.resolve()):sha(p) for p in inputs},
        interpretation='The default changes only channels passing the 0.1% production-closure diagnostic. Conditional-ratio sensitivity instead normalizes each supplied ground/isomer pair to its sum while preserving the independently scored total reaction rate. This does not close inconsistent absolute production data. Total reaction rates and parent loss remain fixed. Other branches, spectrum error and mixed-library differences remain open. Diagnostic histories only; no app or delayed-source replacement.')
    output.write_text(json.dumps(result,allow_nan=False)+'\n');return result


if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('base');p.add_argument('output');p.add_argument('--depth',type=int,choices=[8,16],default=8);p.add_argument('--conditional-ratios',action='store_true');a=p.parse_args();run(a.base,a.depth,a.output,a.conditional_ratios)
