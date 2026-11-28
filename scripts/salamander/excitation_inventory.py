"""Audit stored isomer excitation separately from instantaneous decay power.

MF1/MT451 ELIS supplies state energy. Mean decay energy includes daughter mass
differences and neutrino exclusions; it is not a substitute for ELIS.
This is a stock ledger, not a closure of missing production branches.
"""
import argparse
import io
import json
from pathlib import Path
import re
import zipfile
import numpy as np
import openmc.data
from radiation_accounting import EV_J, sha
from spatial_decay import verify_dependencies


def energies(archive,names):
    result={};missing=[]
    with zipfile.ZipFile(archive) as source:
        members={}
        for member in source.namelist():
            match=re.search(r'dec-\d+_([A-Za-z]+)_(\d+)(m\d+)?\.endf$',member)
            if match:
                symbol,mass,state=match.groups();members[symbol+str(int(mass))+('_'+state if state else '')]=member
        for name in sorted(names):
            if '_m' not in name:result[name]=0.;continue
            if name not in members:missing.append(name);continue
            ev=openmc.data.endf.Evaluation(io.StringIO(source.read(members[name]).decode()))
            energy=ev.target['excitation_energy']
            expected=openmc.data.gnds_name(ev.target['atomic_number'],ev.target['mass_number'],ev.target['isomeric_state'])
            if expected!=name or not np.isfinite(energy) or energy<=0:
                raise ValueError('Invalid evaluated isomer energy: '+name)
            result[name]=float(energy)
    return result,missing


def inventory(history,state_energy):
    times=[row['timeS'] for row in history['regions'][0]['samples']]
    if len(times)<2 or not np.all(np.isfinite(times)) or not np.all(np.diff(times)>0):
        raise ValueError('Supply increasing finite inventory times.')
    stock=np.zeros(len(times));unresolved={}
    for region in history['regions']:
        if [row['timeS'] for row in region['samples']]!=times:raise ValueError('Region inventory times differ.')
        for i,row in enumerate(region['samples']):
            for name,atoms in row['atoms'].items():
                if not np.isfinite(atoms) or atoms < -1e-12:raise ValueError('Invalid stored-energy inventory.')
                if name in state_energy:stock[i]+=max(0,atoms)*state_energy[name]*EV_J
                elif atoms>0:unresolved[name]=max(unresolved.get(name,0),atoms)
    return dict(samples=[dict(timeS=t,storedKnownExcitationJ=float(s)) for t,s in zip(times,stock)],
        intervalNetStorageW=(np.diff(stock)/np.diff(times)).tolist(),unresolvedMaximumAtomsPerRegion=unresolved,
        scope='Known-state excitation stock. Interval differences are net storage rates, not emitted or deposited heat. Unknown states are not assigned zero energy.')


def run(history_path,archive,output):
    history_path,archive,output=map(Path,[history_path,archive,output])
    if output.exists():raise FileExistsError(output)
    history=json.loads(history_path.read_text());verify_dependencies(history,history_path.parent)
    if sha(history['chain'])!=history['chainSHA256']:raise ValueError('Stale excitation inventory chain.')
    names={n for region in history['regions'] for row in region['samples'] for n,a in row['atoms'].items() if a>0}
    values,missing=energies(archive,names)
    result=dict(qualified=False,**inventory(history,values),stateEnergyEV={n:e for n,e in values.items() if e},
        missingEvaluations=missing,conditionalOmissionProbabilityUpper=history['conditionalOmissionProbabilityUpper'],
        inputSHA256={str(p):sha(p) for p in [history_path,archive,Path(__file__)]},
        remaining=['Unsupported arrival counters have no stored-energy bound','Production/decay channel energy ledger and transport cutoffs remain separate','No thermal coupling qualification'])
    output.parent.mkdir(parents=True,exist_ok=True);output.write_text(json.dumps(result,indent=2,allow_nan=False)+'\n')
    return result


if __name__=='__main__':
    p=argparse.ArgumentParser()
    for name in ['history','archive','output']:p.add_argument(name)
    a=p.parse_args();run(a.history,a.archive,a.output)
