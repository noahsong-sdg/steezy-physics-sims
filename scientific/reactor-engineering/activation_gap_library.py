"""Extend the frozen library with explicitly matched physical nuclear states."""
import io
import json
from pathlib import Path
import sys
import zipfile
import numpy as np
import openmc.data
import openmc.deplete
from current_inventory_transport import ROOT, DATA, sha
from fusion_chain import supplement

REQUESTS={'Hf182_m1':'Hf182m','Ta182_m2':'Ta182m','Tc100':'Tc100'}
DECAYS=DATA/'ENDF-B-VIII.0_decay.zip'


def match_state(name,neutron,decay):
    if decay.gnds_name!=name:raise ValueError('Wrong decay reference state.')
    n,d=neutron.target,decay.target
    if any(n[k]!=d[k] for k in ('atomic_number','mass_number','state')):
        raise ValueError('Neutron and decay evaluations describe different nuclear levels.')
    if abs(n['excitation_energy']-d['excitation_energy'])>100.:
        raise ValueError('Excitation energies differ by more than the declared 100 eV rounding allowance.')
    if neutron.gnds_name!=name and (neutron.gnds_name,name)!=('Ta182_m1','Ta182_m2'):
        raise ValueError('Undeclared nuclear-state label change.')
    return dict(neutronName=neutron.gnds_name,decayName=name,neutronLevel=n['state'],decayLevel=d['state'],
        neutronExcitationEV=n['excitation_energy'],decayExcitationEV=d['excitation_energy'],
        scope='Match atomic number, mass number, level number, and excitation energy. Preserve decay half-life; neutron stable flags do not replace decay data.')


def build(raw_folder,output):
    raw_folder=Path(raw_folder).resolve();output=Path(output).resolve();output.mkdir(exist_ok=False)
    parent=ROOT/'output/current-inventory-library-v4-20261130'
    library=openmc.data.DataLibrary.from_xml(parent/'activation-library-v3.xml')
    manifest=json.loads((parent/'activation-library-v3.json').read_text())
    if sha(parent/'activation-library-v3.xml')!=manifest['librarySHA256']:raise ValueError('Changed parent library.')
    for row in manifest['files'].values():
        if sha(row['path'])!=row['sha256']:raise ValueError('Changed parent evaluation.')
    evaluations={};identities={};dependencies=[Path(__file__),DECAYS,parent/'activation-library-v3.xml',parent/'activation-library-v3.json',
        ROOT/'docs/requirements/studies/S-02-ACTIVATION-GAP-EXTENSION.md',Path(supplement.__code__.co_filename)]
    with zipfile.ZipFile(DECAYS) as archive:
        for name,tag in REQUESTS.items():
            z,a,state=openmc.data.zam(name);symbol=openmc.data.ATOMIC_SYMBOL[z]
            member=f'ENDF-B-VIII.0_decay/dec-{z:03}_{symbol}_{a:03}'+(f'm{state}' if state else '')+'.endf'
            decay=openmc.data.endf.Evaluation(io.StringIO(archive.read(member).decode()))
            raw=raw_folder/f'n-{tag}.tendl';evaluation=openmc.data.endf.Evaluation(raw)
            identities[name]=match_state(name,evaluation,decay);evaluations[name]=evaluation;dependencies.append(raw)
            if library.get_by_material(name,'neutron') is not None:raise ValueError('Parent already contains requested state.')
            work=output/f'njoy-{name}';work.mkdir()
            data=openmc.data.IncidentNeutron.from_njoy(raw,temperatures=[293.6],njoy_exec=str(DATA/'njoy-build/njoy'),
                output_dir=str(work),purr=False,heatr=False,gaspr=False,stdout=False)
            if data.name!=evaluation.gnds_name:raise ValueError('Reconstruction changed target identity.')
            data.name=name;data.metastable=state
            path=output/f'{name}.h5';data.export_to_hdf5(path);library.register_file(path)
            manifest['files'][name]=dict(path=str(path),family='TENDL-2025',sha256=sha(path),stateMatch=identities[name])
            print('PROCESSED',name,flush=True)
    library.export_to_xml(output/'activation-library-v3.xml');manifest['librarySHA256']=sha(output/'activation-library-v3.xml')
    (output/'activation-library-v3.json').write_text(json.dumps(manifest,indent=2)+'\n')
    for backing,tag in (('copper','copper'),('stainless316','steel')):
        base=parent if backing=='stainless316' else DATA
        chain_path=base/f'chain-{tag}-2025.xml';mapping_path=chain_path.with_suffix('.json');dependencies.extend([chain_path,mapping_path])
        chain=openmc.deplete.Chain.from_xml(chain_path);mapping=json.loads(mapping_path.read_text());additions=[]
        for name,evaluation in evaluations.items():
            physical,added=supplement(chain,name,evaluation)
            mapping['rawReactionMappings'][name]=physical;additions.extend(added)
        target=output/chain_path.name;chain.export_to_xml(target)
        mapping['chainSHA256']=sha(target);mapping['gapExtensionAddedChannels']=additions
        target.with_suffix('.json').write_text(json.dumps(mapping,indent=2)+'\n')
    dependencies.append(DATA/'njoy-build/njoy')
    receipt=dict(qualified=False,appIntegrationAllowed=False,stateMatches=identities,inputSHA256={str(p.resolve()):sha(p) for p in dependencies},
        outputSHA256={str(p):sha(p) for p in output.glob('*') if p.is_file()},scope='Additional product neutron evaluations; initial transport materials and source remain unchanged.')
    (output/'extension.json').write_text(json.dumps(receipt,indent=2)+'\n')


if __name__=='__main__':build(sys.argv[1],sys.argv[2])
