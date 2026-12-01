"""Source-matched transmutation with explicit data and branch envelopes."""
from copy import deepcopy
import gzip
import json
from pathlib import Path
import sys
import time
import numpy as np
import openmc
import openmc.deplete
from current_inventory_transport import ROOT, DATA, sha, verify
from activation_rates import fold
from activation_history import solve
from activation_bound import bound
from decay_envelope import envelope
from lumped_products import fold as fold_lumped
from radiation_accounting import EV_J

TIMES = [0., 1., 2., 5., 10., 10.01, 10.1, 10.5, 11., 12., 15.]


def initial_atoms(record, region):
    cell = 'film' if region%32 < 16 else 'backing'
    atoms = {n: density*record['volumesCM3'][region]*1e24 for n, density in record['initialDensities'][cell].items()}
    if 'C0' in atoms:
        carbon = atoms.pop('C0')
        atoms.update({n: carbon*openmc.data.NATURAL_ABUNDANCE[n] for n in ('C12', 'C13')})
    return atoms


def replace_initial_rates(record, means, errors):
    for item in record['isotopeReactions']:
        for i in range(64):
            cell = 'film' if i%32 < 16 else 'backing'
            if cell != item['cell']:
                continue
            for channel, mts in item['channels'].items():
                indices = [item['mts'].index(mt) for mt in mts]
                means[i].setdefault(item['nuclide'], {})[channel] = sum(item['perAtomS'][i][j] for j in indices)
                errors[i].setdefault(item['nuclide'], {})[channel] = sum(item['perAtomSE'][i][j] for j in indices)


def fusion_births(record, region, source):
    if region//32 != 0 or region%32 >= 16:
        return 0.
    low, high = np.asarray(record['zCM'])[region%32:region%32+2]/100
    return sum(source['result']['particleRateS']*b['probability']*
        max(0., min(high,b['z1M'])-max(low,b['z0M']))/(b['z1M']-b['z0M']) for b in source['bins'])


def all_residual_states(chain):
    """Give every evaluated residual state its full channel production rate."""
    upper = deepcopy(chain); states = {}
    for node in chain.nuclides:
        states.setdefault(node.name.split('_')[0], []).append(node.name)
    changes = []
    for node in upper.nuclides:
        groups = {}
        for reaction in node.reactions:
            groups.setdefault(reaction.type, []).append(reaction)
        replaced = []
        for reactions in groups.values():
            coefficient = max(1., sum(r.branching_ratio for r in reactions))
            targets = {target for r in reactions for target in (states[r.target.split('_')[0]] if r.target else [None])}
            for target in sorted(targets, key=lambda x: x or ''):
                replaced.append(reactions[0]._replace(target=target, branching_ratio=coefficient))
        if replaced != node.reactions:
            changes.append(node.name)
        node.reactions = replaced
    return upper, changes


def run(path, output, levels=(0, 1)):
    path, output = Path(path).resolve(), Path(output).resolve(); output.mkdir(exist_ok=False)
    record = json.loads(path.read_text()); verify(record['inputSHA256'])
    meta = json.loads((path.parent/'input.json').read_text()); verify(meta['inputs']); verify(meta['dependencies'])
    backing = record['backing']; tag = 'steel' if backing=='stainless316' else 'copper'
    chain_path = DATA/f'chain-{tag}-2025.xml'; mapping_path = chain_path.with_suffix('.json')
    library_path = DATA/'activation-library-v3.xml'; manifest_path = library_path.with_suffix('.json')
    manifest = json.loads(manifest_path.read_text())
    if sha(library_path)!=manifest['librarySHA256']:
        raise ValueError('Changed activation library index.')
    for entry in manifest['files'].values():
        if sha(entry['path'])!=entry['sha256']:
            raise ValueError('Changed activation evaluation.')
    mappings = json.loads(mapping_path.read_text())['rawReactionMappings']
    chain = openmc.deplete.Chain.from_xml(chain_path); upper_chain, branch_parents = all_residual_states(chain)
    library = openmc.data.DataLibrary.from_xml(library_path)
    paths = {n:e['path'] for e in library.libraries for n in e['materials']}
    source_path = ROOT/f"output/graduate-study-losses-20261130/transport-v2/{backing}-r4-z16-s101/baseline/source.json"
    source = json.loads(source_path.read_text())
    initial_names = {n for i in range(64) for n in initial_atoms(record,i)}
    dependencies = [Path(__file__), path, path.parent/'result.json', chain_path, mapping_path,
        library_path, manifest_path, source_path,
        *[ROOT/'scripts/salamander'/f'{name}.py' for name in ('activation_rates','activation_history','activation_inventory',
            'activation_coverage','activation_bound','decay_envelope','lumped_products')]]
    receipt = dict(qualified=False, appIntegrationAllowed=False, backing=backing, seed=record['seed'],
        inputSHA256={str(p):sha(p) for p in dependencies}, chain=str(chain_path), levels=[])
    (output/'receipt.json').write_text(json.dumps(receipt,indent=2)+'\n')
    for level in levels:
        start=time.monotonic(); spectrum=record['spectra'][level]
        print('fold',backing,record['seed'],level+1,flush=True)
        rates=fold(chain,library,spectrum,mappings)
        replace_initial_rates(record,rates['rates'],rates['conservativeSE'])
        lumped=fold_lumped(initial_names,paths,spectrum)
        regions=[]; omission=0.; branch_omission=0.
        for i, means in enumerate(rates['rates']):
            atoms=initial_atoms(record,i); births=fusion_births(record,i,source)
            samples=solve(chain,atoms,means,lumped[i],TIMES,births/atoms['H3'] if births else 0.)
            coarse=solve(chain,atoms,means,lumped[i],[0.,10.,15.],births/atoms['H3'] if births else 0.)
            time_error=max(abs(coarse[-1]['emittedRecoverableW']-samples[-1]['emittedRecoverableW']),
                abs(coarse[1]['emittedRecoverableW']-samples[TIMES.index(10.)]['emittedRecoverableW']))
            high={n:{c:v+5*rates['conservativeSE'][i][n][c] for c,v in channels.items()} for n,channels in means.items()}
            high_lumped={n:dict(lossPerAtomS=x['lossPerAtomS'],productionPerAtomS={d:v+5*x['productionConservativeSE'][d]
                for d,v in x['productionPerAtomS'].items()}) for n,x in lumped[i].items()}
            upper_atoms=dict(atoms)
            if births:upper_atoms['He4']=upper_atoms.get('He4',0)+10*births
            missing=bound(chain,upper_atoms,high,lumped=high_lumped)
            broad_missing=bound(upper_chain,upper_atoms,high,lumped=high_lumped)
            power=envelope(chain,upper_atoms,high,high_lumped)
            broad_power=envelope(upper_chain,upper_atoms,high,high_lumped)
            if broad_power['recoverableEmissionUpperW']+1e-15 < power['recoverableEmissionUpperW']:
                raise ValueError('The branch envelope does not dominate nominal emission.')
            omission+=missing['conditionalOmissionProbabilityUpper']; branch_omission+=broad_missing['conditionalOmissionProbabilityUpper']
            regions.append(dict(index=i,r0CM=record['rCM'][i//32],r1CM=record['rCM'][i//32+1],
                z0CM=record['zCM'][i%32],z1CM=record['zCM'][i%32+1],volumeCM3=record['volumesCM3'][i],
                fusionRateS=births,samples=samples,timeSplitEmissionErrorW=time_error,
                omission=missing,branchOmission=broad_missing,emissionUpper=power,branchEmissionUpper=broad_power))
            if i%8==7:print('regions',i+1,'seconds',time.monotonic()-start,flush=True)
        raw=output/f'history-e{level+1}.json.gz'
        with gzip.open(raw,'wt') as stream:json.dump(dict(regions=regions),stream)
        summary=dict(energyRefinement=level+1,path=str(raw),sha256=sha(raw),
            timeSplitMaximumEmissionErrorW=max(r['timeSplitEmissionErrorW'] for r in regions),
            conditionalOmissionProbabilityUpper=min(1.,omission),branchOmissionProbabilityUpper=min(1.,branch_omission),
            emittedW=[sum(r['samples'][j]['emittedRecoverableW'] for r in regions) for j in range(len(TIMES))],timesS=TIMES,
            emissionUpperW=sum(r['emissionUpper']['recoverableEmissionUpperW'] for r in regions),
            branchEmissionUpperW=sum(r['branchEmissionUpper']['recoverableEmissionUpperW'] for r in regions),
            branchParents=branch_parents,elapsedS=time.monotonic()-start)
        receipt['levels'].append(summary); (output/'receipt.json').write_text(json.dumps(receipt,indent=2)+'\n')
        print('level complete',level+1,'emission',summary['emittedW'][-1],'omission',summary['conditionalOmissionProbabilityUpper'],
            'branch omission',summary['branchOmissionProbabilityUpper'],flush=True)
    verify(receipt['inputSHA256']);receipt['complete']=True
    (output/'receipt.json').write_text(json.dumps(receipt,indent=2)+'\n')


if __name__=='__main__':
    run(sys.argv[1],sys.argv[2])
