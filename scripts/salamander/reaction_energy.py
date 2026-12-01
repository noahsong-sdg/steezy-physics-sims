"""Independent neutron reaction-Q accounting from the original ENDF evaluation.

OpenMC uses cm and eV. Report power in W. Retain both ground-state QM and
kinematic QI; breakup flags must not be discarded when auditing activation.
"""
import argparse
import io
import json
from pathlib import Path
import re
import zipfile
import numpy as np
import openmc
import openmc.data
from beam_target import XS, run
from radiation_accounting import sha, EV_J

ARCHIVE = Path('/Users/noahs/Developer/fusion-framework-benchmark/activation-data/ENDF-B-VII.1-neutrons.zip')


def evaluations(archive):
    result = {}
    with zipfile.ZipFile(archive) as files:
        for filename in files.namelist():
            match = re.search(r'n-\d+_([A-Za-z]+)_(\d+)(m\d*)?\.endf$',filename)
            if match:
                element,mass,metastable = match.groups()
                name = element+str(int(mass))
                if metastable:
                    name += '_m'+(metastable[1:] or '1')
                result[name] = filename
    return result


def reaction_q(evaluation, mt):
    stream = io.StringIO(evaluation.section[3,mt])
    openmc.data.endf.get_head_record(stream)
    (qm,qi,_,breakup),xs = openmc.data.endf.get_tab1_record(stream)
    return dict(qmEV=qm,qiEV=qi,breakup=int(breakup)),xs


def prepare(parent,directory,particles=100000,seed=101):
    parent,directory = Path(parent),Path(directory)
    source = json.loads((parent/'source.json').read_text())
    directory.mkdir(exist_ok=False)
    openmc.reset_auto_ids()
    model = openmc.Model.from_xml(parent/'geometry.xml',parent/'materials.xml',parent/'settings.xml',parent/'tallies.xml')
    model.settings.particles,model.settings.seed = particles,seed
    model.tallies = openmc.Tallies([t for t in model.tallies if t.name in ['material_heating','escaped_energy']])
    library = openmc.data.DataLibrary.from_xml(XS)
    paths = {n:e['path'] for e in library.libraries if e['type']=='neutron' for n in e['materials']}
    entries = evaluations(ARCHIVE)
    definitions = []
    with zipfile.ZipFile(ARCHIVE) as files:
        for cell in model.geometry.get_all_material_cells().values():
            for name in cell.fill.get_nuclides():
                evaluation = openmc.data.endf.Evaluation(io.StringIO(files.read(entries[name]).decode()))
                neutron = openmc.data.IncidentNeutron.from_hdf5(paths[name])
                records = []
                for mt,reaction in neutron.reactions.items():
                    if reaction.redundant or (3,int(mt)) not in evaluation.section:
                        continue
                    info,xs = reaction_q(evaluation,int(mt))
                    if info['qmEV'] != 0 or info['breakup'] or int(mt)==5:
                        records.append(dict(mt=int(mt),**info))
                tally = openmc.Tally(name=f'reaction_Q_{cell.id}_{name}')
                tally.filters = [openmc.CellFilter([cell]),openmc.ParticleFilter(['neutron'])]
                tally.nuclides,tally.scores = [name],[str(r['mt']) for r in records]
                tally.estimator = 'tracklength'
                model.tallies.append(tally)
                definitions.append(dict(tally=tally.name,nuclide=name,records=records))
    model.export_to_xml(directory)
    for filename in ['transport.i','source.json']:
        (directory/filename).write_bytes((parent/filename).read_bytes())
    parent_meta = json.loads((parent/'accounting-input.json').read_text())
    meta = dict(archiveSHA256=sha(ARCHIVE),codeSHA256=sha(__file__),definitions=definitions,
        sourceNeutronW=source['result']['neutronPowerW'],neutronRateS=source['result']['neutronRateS'],
        outwardSigns=parent_meta['outwardSigns'],
        inputSHA256={n:sha(directory/n) for n in ['geometry.xml','materials.xml','settings.xml','tallies.xml','source.json','transport.i']})
    (directory/'reaction-input.json').write_text(json.dumps(meta,indent=2)+'\n')
    return meta


def summarize(directory):
    directory = Path(directory)
    meta = json.loads((directory/'reaction-input.json').read_text())
    if sha(__file__) != meta['codeSHA256'] or any(sha(directory/n)!=v for n,v in meta['inputSHA256'].items()):
        raise ValueError('Stale independent reaction-energy inputs.')
    factor = meta['neutronRateS']*EV_J
    q,se,unresolved = 0.,0.,[]
    with openmc.StatePoint(directory/'statepoint.30.h5') as statepoint:
        for definition in meta['definitions']:
            tally = statepoint.get_tally(name=definition['tally'])
            for record,mean,error in zip(definition['records'],tally.mean.ravel(),tally.std_dev.ravel()):
                q += record['qmEV']*mean*factor
                se += abs(record['qmEV'])*error*factor
                if record['mt']==5:
                    unresolved.append(dict(nuclide=definition['nuclide'],rateS=float(mean*meta['neutronRateS']),standardErrorS=float(error*meta['neutronRateS'])))
        heat = statepoint.get_tally(name='material_heating')
        escaped = statepoint.get_tally(name='escaped_energy')
        deposition = float(heat.mean.sum()*factor)
        leakage = float((escaped.mean.reshape(-1,2)*np.array(meta['outwardSigns'])[:,None]).sum()*factor)
        se += float((np.abs(heat.std_dev).sum()+np.abs(escaped.std_dev).sum())*factor)
    residual = meta['sourceNeutronW']+q-deposition-leakage
    result = dict(reactionQW=float(q),depositionW=deposition,escapeW=leakage,
        residualW=residual,conservativeSEW=float(se),statisticalBalancePassed=bool(abs(residual)<5*se),
        unresolvedLumpedReactions=unresolved,qualified=False,
        scope='Independent ground-state QM ledger. Lumped MT5 products and stored metastable excitation still need coverage checks.')
    (directory/'reaction-results.json').write_text(json.dumps(result,indent=2)+'\n')
    print(json.dumps(result,indent=2))
    return result


if __name__ == '__main__':
    p=argparse.ArgumentParser();p.add_argument('parent');p.add_argument('directory')
    p.add_argument('--particles',type=int,default=100000);p.add_argument('--seed',type=int,default=101)
    args=p.parse_args()
    prepare(args.parent,args.directory,args.particles,args.seed);run(args.directory);summarize(args.directory)
