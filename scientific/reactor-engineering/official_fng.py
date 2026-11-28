"""Reproduce the supplied IAEA FNG-STR on-axis reaction-rate model.

This streaming experiment is distinct from the 1994 homogeneous steel block.
Missing measurements and zero-score bins cannot establish agreement.
"""
import argparse
import csv
import hashlib
import importlib.util
import json
import os
from pathlib import Path
import sys
from unittest.mock import patch
import h5py
import numpy as np
import openmc
from published import XS

CELLS={1:[135,158,181,204,602,239,262,285,308,331,363,386,398],
       2:[605,606,607,608,609,610,611,612,602,603,604]}
VOLUME=.1*1.8**2/4*np.pi
sha=lambda p:hashlib.sha256(Path(p).read_bytes()).hexdigest()


def prepare(archive,output,particles,seed):
    archive,output=Path(archive).resolve(),Path(output).resolve()
    if output.exists():raise FileExistsError(output)
    root=archive/'OpenMC';previous=Path.cwd();old_path=sys.path.copy()
    try:
        os.chdir(root);sys.path.insert(0,str(root))
        spec=importlib.util.spec_from_file_location('official_fng',root/'fng_str_model.py')
        module=importlib.util.module_from_spec(spec);spec.loader.exec_module(module)
        with patch.dict(openmc.config,{'cross_sections':str(XS)}),patch.object(sys,'argv',['official','-r','-p',str(particles),'-s','1']),patch.object(openmc.Model,'run',lambda self,**kwargs:self):
            openmc.reset_auto_ids();model=module.main()
        model.settings.batches=40;model.settings.seed=seed
        output.mkdir(parents=True);model.export_to_xml(output)
    finally:
        os.chdir(previous);sys.path[:]=old_path
    inputs=[p for p in archive.rglob('*') if p.is_file() and '__pycache__' not in p.parts]+[XS,Path(__file__).resolve()]
    record=dict(schemaVersion=1,qualified=False,experiment='FNG-STR streaming',histories=40*particles,seed=seed,
        sourceURL='https://www-nds.iaea.org/conderc/fng_str',nuclearData=str(XS),
        changes=['40 batches','requested particles and seed','local ENDF/B-VII.1 library'],
        inputSHA256={str(p):sha(p) for p in inputs},xmlSHA256={p.name:sha(p) for p in output.glob('*.xml')})
    (output/'official-model.json').write_text(json.dumps(record,indent=2)+'\n')


def compare(archive,directory):
    archive,directory=Path(archive).resolve(),Path(directory).resolve()
    manifest=directory/'official-model.json'
    if manifest.exists():
        record=json.loads(manifest.read_text())
        for path,digest in record['inputSHA256'].items():
            if sha(path)!=digest:raise ValueError('Stale official benchmark input: '+path)
        for name,digest in record['xmlSHA256'].items():
            if sha(directory/name)!=digest:raise ValueError('Stale official benchmark XML: '+name)
    experiment=archive/'experimental_data/results_experiment.h5'
    statepoint=directory/'statepoint.40.h5';rows=[]
    with h5py.File(experiment) as measured,openmc.StatePoint(statepoint) as state:
        for group,cells in CELLS.items():
            volumes=np.array([1]*5+[2]*4+[3]*4 if group==1 else [1]*11)*VOLUME
            for foil in ['al27','ni58','nb93','au197']:
                data=measured[f'reaction_rates_onaxis/group_{group}/{foil}/table'][:]
                csv_path=archive/f'OpenMC/onaxis_group{group}_{foil}.csv'
                with csv_path.open() as stream:
                    archived={int(r['cell']):float(r['mean']) for r in csv.DictReader(stream)}
                if len(data)!=len(cells):raise ValueError('Foil group length differs from supplied cell mapping.')
                tally=state.get_tally(name=foil+'_irdff_rr');bins=list(tally.find_filter(openmc.CellFilter).bins)
                means=tally.get_values(filters=[openmc.ParticleFilter],filter_bins=[('neutron',)]).ravel()
                errors=tally.get_values(filters=[openmc.ParticleFilter],filter_bins=[('neutron',)],value='std_dev').ravel()
                for cell,volume,entry in zip(cells,volumes,data):
                    observed=float(entry['mean']);error=float(entry['std. dev.'])
                    if not np.isfinite(observed):continue
                    if observed<=0:raise ValueError('Reaction-rate ratio requires a positive measurement.')
                    i=bins.index(cell);value=float(means[i]/volume);se=float(errors[i]/volume)
                    position=entry['y(cm)'];position=position.decode() if isinstance(position,bytes) else float(position)
                    rows.append(dict(group=group,foil=foil,cell=cell,position=position,measured=observed,
                        reportedSE=error,calculated=value,calculatedSE=se,ratio=value/observed,
                        relativeMCSE=se/value if value>0 else None,positiveScore=value>0,
                        archivedCalculated=archived[cell],archivedRatio=archived[cell]/observed))
    result=dict(schemaVersion=1,qualified=False,rows=rows,
        inputSHA256={str(p):sha(p) for p in [experiment,statepoint,Path(__file__),archive/'OpenMC/statepoint_to_csv.py']+list((archive/'OpenMC').glob('onaxis_group*.csv'))},
        interpretation='Supplied cell order and volumes; neutron IRDFF-II responses per atom per source. Missing measurements excluded. Zero scores are unresolved. Archived CSV values are calculations, not measurements; their transport library is unspecified here. Statistical precision and independent seeds remain separate gates.')
    (directory/'official-comparison.json').write_text(json.dumps(result,indent=2,allow_nan=False)+'\n')
    return result


if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('action',choices=['prepare','compare']);p.add_argument('archive');p.add_argument('directory')
    p.add_argument('--particles',type=int,default=10000);p.add_argument('--seed',type=int,default=909);a=p.parse_args()
    if a.action=='prepare':prepare(a.archive,a.directory,a.particles,a.seed)
    else:compare(a.archive,a.directory)
